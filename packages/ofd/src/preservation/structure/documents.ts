import { OFDSourceError } from "../error";
import { parseSourceXml, sourceChild, sourceChildren } from "../xml/parse";
import { resolveSourceLocation } from "../archive";
import type { SourceBase } from "../model/types";
import type { SourceElement } from "../xml/types";

/**
 * Resolves a document root and enforces its complete edit policy.
 * @param base - Current immutable source graph.
 * @param path - Existing Document entry.
 * @returns The editable source document root.
 */
export function editableSourceDocument(base: SourceBase, path: string): SourceElement {
  const restrictions = base.documents.get(path);
  if (!restrictions) {
    throw new OFDSourceError(`Unknown OFD document: ${path}`);
  }
  if (restrictions.length) {
    throw new OFDSourceError(restrictions.join(" "));
  }
  return base.xml.get(path)!.root;
}

/** Largest positive ID within each parsed entry root and each resource entry's bytes; both never change once read. */
const maxima = new WeakMap<object, number>();

/**
 * @param key - Entry root or bytes the subtree was read from.
 * @param root - Subtree.
 * @returns Its largest positive OFD ID, or 0.
 */
function largestId(key: object, root: () => SourceElement): number {
  const known = maxima.get(key);
  if (known !== undefined) {
    return known;
  }

  let maximum = 0;
  const pending = [root()];

  while (pending.length) {
    const element = pending.pop()!;
    const id = Number(element.attributes.get("ID")?.value);

    if (Number.isSafeInteger(id) && id > 0) {
      maximum = Math.max(maximum, id);
    }

    pending.push(...element.children);
  }

  maxima.set(key, maximum);
  return maximum;
}

/**
 * Finds the next available native drawing ID from all indexed and declared IDs. Entries unchanged since an earlier
 * revision reuse their parsed roots and bytes, so only changed entries are searched again.
 * @param base - Current source graph.
 * @param path - Existing Document entry.
 * @returns First unused positive OFD numeric ID.
 */
export function nextSourceObjectId(base: SourceBase, path: string): number {
  const root = base.xml.get(path)?.root;
  if (!root || !base.documents.has(path)) {
    throw new OFDSourceError(`Unknown OFD document: ${path}`);
  }

  const common = sourceChild(root, "CommonData");
  const declared = Number(common && sourceChild(common, "MaxUnitID")?.text.trim());

  if (!Number.isSafeInteger(declared) || declared < 1) {
    throw new OFDSourceError("Document requires a valid MaxUnitID for new objects.");
  }

  let maximum = declared;
  const roots = [
    root,
    ...base.pages
      .filter(page => page.documentPath === path)
      .map(page => base.xml.get(page.path)!.root)
  ];
  const owners = [
    path,
    ...base.pages.filter(page => page.documentPath === path).map(page => page.path)
  ];

  for (const [index, owner] of owners.entries()) {
    const element = roots[index]!;
    maximum = Math.max(
      maximum,
      largestId(element, () => element)
    );
    const common = index === 0 ? sourceChild(element, "CommonData")! : element;

    for (const name of ["PublicRes", "DocumentRes", "PageRes"]) {
      for (const location of sourceChildren(common, name)) {
        const resourcePath = resolveSourceLocation(owner, location.text.trim());
        const bytes = base.entries.get(resourcePath);

        if (!bytes) {
          throw new OFDSourceError(`Missing object resource: ${resourcePath}`);
        }

        maximum = Math.max(
          maximum,
          largestId(bytes, () => parseSourceXml(bytes, resourcePath).root)
        );
      }
    }
  }
  if (!Number.isSafeInteger(maximum + 1)) {
    throw new OFDSourceError("Document object ID space is exhausted.");
  }
  return maximum + 1;
}
