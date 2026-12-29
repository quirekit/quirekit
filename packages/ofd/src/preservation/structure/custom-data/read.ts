import { resolveSourceLocation } from "../../archive";
import { OFDSourceError } from "../../error";
import type { SourceBase } from "../../model/types";
import { ofdNamespace, parseSourceXml, sourceChild, sourceChildren } from "../../xml/parse";
import type { SourceXml } from "../../xml/types";
import type { OFDSourceCustomTag } from "./types";
import { loadCustomXml } from "./xml";

/**
 * Resolves business part references without interpreting the payload or its schema.
 * @param base - Current immutable source.
 * @param documentPath - Owning Document entry.
 * @returns The declared tags in list order.
 */
export function readSourceCustomTags(base: SourceBase, documentPath: string): readonly OFDSourceCustomTag[] {
  const file = sourceTagList(base, documentPath);
  if (!file) return Object.freeze([]);
  return Object.freeze(sourceChildren(file.list.root, "CustomTag").flatMap(tag => {
    const typeId = tag.attributes.get("TypeID")?.value;
    const namespace = tag.attributes.get("NameSpace")?.value ?? typeId;
    if (typeId !== undefined && tag.attributes.has("NameSpace")) throw new OFDSourceError("Ambiguous custom-tag dialect.");
    if (namespace === undefined) return [];
    const filePath = resolveSourceLocation(file.path, sourceChild(tag, "FileLoc")?.text.trim() ?? "");
    const schemaLocation = sourceChild(tag, "SchemaLoc")?.text.trim();
    const schemaPath = schemaLocation ? resolveSourceLocation(file.path, schemaLocation) : undefined;
    return [Object.freeze({ namespace, filePath, ...(typeId !== undefined && { typeId }), ...(schemaPath && { schemaPath }) })];
  }));
}

/**
 * Reads a namespace-owned opaque payload without interpreting other business schemas.
 * @param base - Current immutable source.
 * @param documentPath - Owning Document entry.
 * @param namespace - Exact business namespace.
 * @returns Direct payload text, or undefined when that namespace is absent.
 */
export function readSourceCustomData(
  base: SourceBase,
  documentPath: string,
  namespace: string
): string | undefined {
  const file = sourceTagList(base, documentPath);
  if (!file) return undefined;
  const { path, list } = file;
  // Entries keep their bytes across revisions until rewritten, so the tag list and payloads are read once per version.
  let tags = tagLists.get(list);

  if (!tags) {
    tags = new Map();

    for (const tag of sourceChildren(list.root, "CustomTag")) {
      const name = tag.attributes.get("NameSpace")?.value;
      if (name === undefined) {
        continue;
      }
      tags.set(
        name,
        tags.has(name)
          ? null
          : resolveSourceLocation(path, sourceChild(tag, "FileLoc")?.text.trim() ?? "")
      );
    }

    tagLists.set(list, tags);
  }

  const dataPath = tags.get(namespace);

  if (dataPath === null) {
    throw new OFDSourceError("Ambiguous custom-data namespace.");
  }
  if (dataPath === undefined) {
    return undefined;
  }

  const data = base.entries.get(dataPath);

  if (!data) {
    throw new OFDSourceError(`Missing custom-data entry: ${dataPath}`);
  }

  const cached = payloads.get(data);

  if (cached && cached.namespace === namespace) {
    return cached.text;
  }

  const payload = parseSourceXml(data, dataPath);

  if (
    payload.root.namespace !== namespace ||
    payload.root.localName !== "Data" ||
    payload.root.children.length
  ) {
    throw new OFDSourceError("Business payload requires its own schema adapter.");
  }

  rememberSourceCustomPayload(data, namespace, payload.root.text);
  return payload.root.text;
}

/** @param base - Current source. @param documentPath - Owning Document part. @returns A validated tag list when declared. */
function sourceTagList(base: SourceBase, documentPath: string): { path: string; list: SourceXml } | undefined {
  const root = base.xml.get(documentPath)?.root;
  if (!root || !base.documents.has(documentPath)) throw new OFDSourceError("Unknown custom-data document.");
  const location = sourceChild(root, "CustomTags")?.text.trim();
  if (!location) return undefined;
  const path = resolveSourceLocation(documentPath, location);
  const list = loadCustomXml(base.entries, path);
  if (list.root.namespace !== ofdNamespace || list.root.localName !== "CustomTags") {
    throw new OFDSourceError("Invalid custom-tag list.");
  }
  return { path, list };
}

/** @param data - New XML bytes. @param namespace - Payload namespace. @param text - Canonical character data. */
export function rememberSourceCustomPayload(data: Uint8Array, namespace: string, text: string): void {
  payloads.set(data, { namespace, text });
}

/** Namespace to payload path of each parsed tag list; null marks an ambiguous namespace. */
const tagLists = new WeakMap<SourceXml, Map<string, string | null>>();
/** Payload text of each parsed payload, by payload bytes. */
const payloads = new WeakMap<Uint8Array, { readonly namespace: string; readonly text: string }>();
