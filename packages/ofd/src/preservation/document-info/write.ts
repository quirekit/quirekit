import { OFDSourceError } from "../error";
import type { SourceBase } from "../model/types";
import { editableSourceDocument } from "../structure/documents";
import { applySourceEdits } from "../xml/edits";
import { sourceChild } from "../xml/parse";
import type { SourceEdit, SourceElement } from "../xml/types";
import {
  documentInfoElements,
  readSourceDocumentInfo,
  sourceCustomDataEntries,
  sourceDocumentBody
} from "./read";
import type { OFDSetDocumentInfoChange } from "./types";

/** DocInfo children in the GB/T 33190 sequence, which new elements must respect. */
const sequence = [
  "DocID",
  "Title",
  "Author",
  "Subject",
  "Abstract",
  "CreationDate",
  "ModDate",
  "DocUsage",
  "Cover",
  "Keywords",
  "Creator",
  "CreatorVersion",
  "CustomDatas"
];

/**
 * @param value - Character data.
 * @returns XML-escaped text; a carriage return is a reference so it survives line-end normalization.
 */
function escape(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll("\r", "&#13;");
}

/**
 * @param value - Attribute value.
 * @returns Escaped for double quotes; whitespace controls are references so they survive attribute normalization.
 */
function escapeAttribute(value: string): string {
  return escape(value).replaceAll('"', "&quot;").replaceAll("\n", "&#10;").replaceAll("\t", "&#9;");
}

/**
 * @param value - Candidate text.
 * @returns Whether it is safe XML character data of a reasonable size.
 */
function validText(value: string): boolean {
  return (
    value.length <= 4096 && !/[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]|\p{Surrogate}/u.test(value)
  );
}

/**
 * Changes only the requested DocInfo fields of one document, in place: other children, attributes and bytes
 * stay as they are, and an unchanged request leaves `OFD.xml` untouched. Edit restrictions of the document apply.
 * @param base - Current source graph.
 * @param change - Requested fields.
 * @param entries - Transaction-owned archive.
 */
export function setSourceDocumentInfo(
  base: SourceBase,
  change: OFDSetDocumentInfoChange,
  entries: Map<string, Uint8Array>
): void {
  editableSourceDocument(base, change.documentPath);
  if (!change.info || typeof change.info !== "object") {
    throw new OFDSourceError("Invalid document information.");
  }

  const current = readSourceDocumentInfo(base, change.documentPath);
  const body = sourceDocumentBody(base, change.documentPath);
  const xml = base.xml.get("OFD.xml")!;
  const info = sourceChild(body, "DocInfo");
  const prefix = (info ?? body).name.includes(":") ? `${(info ?? body).name.split(":")[0]}:` : "";
  const element = (name: string, content: string) =>
    `<${prefix}${name}>${content}</${prefix}${name}>`;
  // Resolve each requested field to its new markup, or "" to remove it, skipping values that did not change.
  const writes = new Map<string, string>();
  if (change.newDocumentId !== undefined) {
    if (!/^[0-9a-f]{32}$/iu.test(change.newDocumentId)) throw new OFDSourceError("Invalid OFD document ID.");
    if (change.newDocumentId !== (info && sourceChild(info, "DocID")?.text.trim())) {
      writes.set("DocID", element("DocID", change.newDocumentId));
    }
  }

  for (const [field, name] of Object.entries(documentInfoElements) as [
    keyof typeof documentInfoElements,
    string
  ][]) {
    if (!Object.hasOwn(change.info, field)) {
      continue;
    }
    const value = change.info[field];
    if (field === "keywords") {
      if (
        value != null &&
        (!Array.isArray(value) || value.some(word => typeof word !== "string" || !validText(word)))
      ) {
        throw new OFDSourceError("Invalid document keywords.");
      }

      const words = ((value ?? []) as readonly string[]).map(word => word.trim()).filter(Boolean);

      if (JSON.stringify(words) === JSON.stringify(current.keywords ?? [])) {
        continue;
      }

      writes.set(
        name,
        words.length
          ? element(name, words.map(word => element("Keyword", escape(word))).join(""))
          : ""
      );
    } else {
      if (value != null && (typeof value !== "string" || !validText(value))) {
        throw new OFDSourceError("Invalid document information text.");
      }

      const text = ((value ?? "") as string).trim();

      if (text === (current[field] ?? "")) {
        continue;
      }

      writes.set(name, text ? element(name, escape(text)) : "");
    }
  }

  const edits: SourceEdit[] = [];
  // Custom properties change inside an existing CustomDatas in place; a new container is written like the other fields.
  const custom = customDataEdits(change.info.customData, info, prefix, element);

  if (custom.container !== undefined) {
    writes.set("CustomDatas", custom.container);
  }

  edits.push(...custom.edits);

  if (!writes.size && !edits.length) {
    return;
  }
  if (!info) {
    // A DocBody without DocInfo gets one in front of DocRoot.
    const content = sequence.map(name => writes.get(name) ?? "").join("");
    if (content) {
      edits.push({
        start: body.contentAt,
        end: body.contentAt,
        value: element("DocInfo", content)
      });
    }
  } else if (info.selfClosing) {
    edits.push({
      start: info.outerStart,
      end: info.outerEnd,
      value: element("DocInfo", sequence.map(name => writes.get(name) ?? "").join(""))
    });
  } else {
    // Existing fields are replaced in place; new ones are grouped before the next present sibling in sequence.
    const inserts = new Map<number, string>();
    for (const [name, value] of [...writes].sort(
      (left, right) => sequence.indexOf(left[0]) - sequence.indexOf(right[0])
    )) {
      const existing = sourceChild(info, name);
      if (existing) {
        edits.push({ start: existing.outerStart, end: existing.outerEnd, value });
        continue;
      }
      if (!value) {
        continue;
      }

      const next = info.children.find(
        child => sequence.indexOf(child.localName) > sequence.indexOf(name)
      );
      const at = next?.outerStart ?? info.closeAt;
      inserts.set(at, (inserts.get(at) ?? "") + value);
    }
    for (const [at, value] of inserts) {
      edits.push({ start: at, end: at, value });
    }
  }
  if (edits.length) {
    entries.set("OFD.xml", new TextEncoder().encode(applySourceEdits(xml.text, edits)));
  }
}

/**
 * Plans the changes of custom properties. Setting a name changes the first entry of that name, or appends one; an empty
 * value removes every entry of that name. Other entries, unknown children and attributes keep their bytes, and a
 * container left without any child is removed with its last entry.
 * @param requested - Values by name, if any.
 * @param info - Existing DocInfo.
 * @param prefix - Namespace prefix.
 * @param element - Markup writer.
 * @returns Edits inside DocInfo, and the markup of a new container.
 */
function customDataEdits(
  requested: Readonly<Record<string, string | null>> | undefined,
  info: SourceElement | undefined,
  prefix: string,
  element: (name: string, content: string) => string
): { edits: SourceEdit[]; container?: string } {
  if (requested === undefined) {
    return { edits: [] };
  }
  if (!requested || typeof requested !== "object" || Array.isArray(requested)) {
    throw new OFDSourceError("Invalid document custom data.");
  }

  const entries = info ? sourceCustomDataEntries(info) : [];
  const container = info ? sourceChild(info, "CustomDatas") : undefined;
  const entry = (name: string, value: string) =>
    `<${prefix}CustomData Name="${escapeAttribute(name)}">${escape(value)}</${prefix}CustomData>`;
  const edits: SourceEdit[] = [];
  const removed = new Set<SourceElement>();
  const added: string[] = [];

  for (const [name, value] of Object.entries(requested)) {
    if (
      !name ||
      !validText(name) ||
      (value != null && (typeof value !== "string" || !validText(value)))
    ) {
      throw new OFDSourceError("Invalid document custom data.");
    }

    const named = entries.filter(item => item.name === name);

    if (!value) {
      for (const item of named) {
        removed.add(item.element);
      }
      continue;
    }

    const first = named[0]?.element;

    if (!first) {
      added.push(entry(name, value));
    } else if (first.text !== value) {
      edits.push(
        first.selfClosing
          ? { start: first.outerStart, end: first.outerEnd, value: entry(name, value) }
          : { start: first.contentAt, end: first.closeAt, value: escape(value) }
      );
    }
  }
  if (!container) {
    return added.length ? { edits, container: element("CustomDatas", added.join("")) } : { edits };
  }
  // The container goes when nothing would remain in it.
  if (!added.length && removed.size && container.children.every(child => removed.has(child))) {
    return { edits: [{ start: container.outerStart, end: container.outerEnd, value: "" }] };
  }
  for (const item of removed) {
    edits.push({ start: item.outerStart, end: item.outerEnd, value: "" });
  }
  if (added.length) {
    edits.push(
      container.selfClosing
        ? {
            start: container.outerStart,
            end: container.outerEnd,
            value: element("CustomDatas", added.join(""))
          }
        : { start: container.closeAt, end: container.closeAt, value: added.join("") }
    );
  }
  return { edits };
}
