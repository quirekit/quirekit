import { resolveSourceLocation } from "../../preservation/archive";
import { applySourceEdits } from "../../preservation/xml/edits";
import { parseSourceXml } from "../../preservation/xml/parse";
import type { SourceEdit, SourceElement } from "../../preservation/xml/types";

const encoder = new TextEncoder();
const namespace = "http://www.ofdspec.org/2016";

/**
 * @param value - Text.
 * @returns XML-escaped text, safe in attributes and character data.
 */
export function escapeXml(value: string): string {
  return value
    .replace(/&/gu, "&amp;")
    .replace(/</gu, "&lt;")
    .replace(/>/gu, "&gt;")
    .replace(/"/gu, "&quot;");
}

/**
 * @param parent - Element.
 * @param name - Local name.
 * @returns Children with that local name in any namespace.
 */
function children(parent: SourceElement, name: string): SourceElement[] {
  return parent.children.filter(child => child.localName === name);
}

/**
 * @param element - Element.
 * @returns Its namespace prefix with the colon, or empty for the default namespace.
 */
function prefix(element: SourceElement): string {
  return element.name.includes(":") ? `${element.name.split(":")[0]}:` : "";
}

/** Where a new signature goes and the list edits that register it. */
export interface SignatureSlot {
  /** Signed Document entry. */
  readonly documentPath: string;
  /** Signature list entry. */
  readonly listPath: string;
  /** New signature ID. */
  readonly id: string;
  /** Directory of the new signature, ending without a slash. */
  readonly directory: string;
  /** Rewritten entries: `OFD.xml` when the body gains its list, and the list itself. */
  readonly updates: ReadonlyMap<string, Uint8Array>;
}

/**
 * Registers a new signature: adds the body's `Signatures` entry when absent (only before the first signature, so later
 * signatures never touch `OFD.xml`), then appends to or creates the signature list with the next `sNNN` ID.
 * @param entries - Package entries.
 * @param documentPath - Requested document, or the first.
 * @param type - Signature type.
 * @param relative - Base signature ID.
 * @param location - Signature description location relative to the list, given the chosen directory.
 * @returns Slot and rewritten entries.
 */
export function allocateSignature(
  entries: ReadonlyMap<string, Uint8Array>,
  documentPath: string | undefined,
  type: "Seal" | "Sign",
  relative: string | undefined
): SignatureSlot {
  const rootXml = parseSourceXml(read(entries, "OFD.xml"), "OFD.xml");
  const bodies = children(rootXml.root, "DocBody");
  const body = bodies.find(item => {
    const root = children(item, "DocRoot")[0]?.text.trim();
    return !documentPath || (root && resolveSourceLocation("OFD.xml", root) === documentPath);
  });
  const root = body && children(body, "DocRoot")[0]?.text.trim();

  if (!body || !root) {
    throw new Error(documentPath ? `找不到要签署的文档 ${documentPath}。` : "OFD.xml 没有文档。");
  }

  const target = resolveSourceLocation("OFD.xml", root);
  const updates = new Map<string, Uint8Array>();
  const declared = children(body, "Signatures")[0]?.text.trim();
  let listPath: string;

  if (declared) {
    listPath = resolveSourceLocation("OFD.xml", declared);
  } else {
    listPath = `${target.split("/").slice(0, -1).concat("Signs").filter(Boolean).join("/")}/Signatures.xml`;
    const tag = `${prefix(body)}Signatures`;
    updates.set(
      "OFD.xml",
      encoder.encode(
        applySourceEdits(rootXml.text, [
          {
            start: body.closeAt,
            end: body.closeAt,
            value: `<${tag}>${escapeXml(listPath)}</${tag}>`
          }
        ])
      )
    );
  }

  const listDirectory = listPath.split("/").slice(0, -1).join("/");
  const existing = entries.get(listPath);
  const list = existing ? parseSourceXml(existing, listPath) : undefined;
  const declarations = list ? children(list.root, "Signature") : [];

  if (
    relative !== undefined &&
    !declarations.some(item => item.attributes.get("ID")?.value === relative)
  ) {
    throw new Error(`依附的签名 ${relative} 不存在。`);
  }
  // IDs follow the recommended sNNN form, one above every number already used.
  const used = declarations.map(item =>
    Number(/(\d+)\s*$/u.exec(item.attributes.get("ID")?.value ?? "")?.[1] ?? 0)
  );
  const maxText = list && children(list.root, "MaxSignId")[0]?.text;
  const next = Math.max(0, ...used, Number(/(\d+)\s*$/u.exec(maxText ?? "")?.[1] ?? 0)) + 1;
  const id = `s${String(next).padStart(3, "0")}`;
  let slot = 0;

  while (
    [...entries.keys()].some(path =>
      path.startsWith(`${listDirectory ? `${listDirectory}/` : ""}Sign_${slot}/`)
    )
  ) {
    slot++;
  }

  const directory = `${listDirectory ? `${listDirectory}/` : ""}Sign_${slot}`;
  const entry = `<${list ? prefix(list.root) : "ofd:"}Signature ID="${id}" Type="${type}" BaseLoc="Sign_${slot}/Signature.xml"${relative !== undefined ? ` Relative="${escapeXml(relative)}"` : ""}/>`;

  if (!list) {
    updates.set(
      listPath,
      encoder.encode(
        `<?xml version="1.0" encoding="UTF-8"?>\n<ofd:Signatures xmlns:ofd="${namespace}"><ofd:MaxSignId>${id}</ofd:MaxSignId>${entry}</ofd:Signatures>`
      )
    );
  } else {
    const edits: SourceEdit[] = [];
    const max = children(list.root, "MaxSignId")[0];
    const last = declarations.at(-1);

    if (max) {
      edits.push({ start: max.contentAt, end: max.closeAt, value: id });
    }

    edits.push(
      last
        ? { start: last.outerEnd, end: last.outerEnd, value: entry }
        : { start: list.root.closeAt, end: list.root.closeAt, value: entry }
    );
    updates.set(listPath, encoder.encode(applySourceEdits(list.text, edits)));
  }
  return { documentPath: target, listPath, id, directory, updates };
}

/**
 * Lists the annotation files of a document, for signatures that leave annotations open (GM/T 0099 B.4).
 * @param entries - Package entries.
 * @param documentPath - Document entry.
 * @returns Annotation list and per-page files.
 * @param listOnly - Leave only the mutable index open and protect existing annotation content.
 */
export function annotationEntries(
  entries: ReadonlyMap<string, Uint8Array>,
  documentPath: string,
  listOnly = false
): Set<string> {
  const files = new Set<string>();
  const document = parseSourceXml(read(entries, documentPath), documentPath).root;
  const location = children(document, "Annotations")[0]?.text.trim();

  if (!location) {
    return files;
  }

  const listPath = resolveSourceLocation(documentPath, location);
  const list = entries.get(listPath);

  if (!list) {
    return files;
  }

  files.add(listPath);
  if (listOnly) return files;

  for (const page of children(parseSourceXml(list, listPath).root, "Page")) {
    const file = children(page, "FileLoc")[0]?.text.trim();
    if (file) {
      files.add(resolveSourceLocation(listPath, file));
    }
  }
  return files;
}

/**
 * @param entries - Package.
 * @param path - Entry.
 * @returns Bytes; absent entries throw.
 */
function read(entries: ReadonlyMap<string, Uint8Array>, path: string): Uint8Array {
  const bytes = entries.get(path);
  if (!bytes) {
    throw new Error(`缺少文件 ${path}。`);
  }
  return bytes;
}
