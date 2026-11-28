import type { SourceBase } from "../model/types";
import { sourceChild, sourceChildren } from "../xml/parse";
import type { SourceElement } from "../xml/types";
import { readSourceDestination } from "./destination";
import type { OFDSourceDestination, OFDSourceOutline } from "./types";

const cache = new WeakMap<SourceBase, Map<string, readonly OFDSourceOutline[]>>();

/**
 * Reads native outlines once per immutable source base and document. Object-only changes reuse the same tree.
 * @param base - Retained source indexes.
 * @param documentPath - Owning Document entry.
 * @returns Deeply immutable outline tree, including titles whose targets cannot be resolved.
 */
export function readSourceOutlines(
  base: SourceBase,
  documentPath: string
): readonly OFDSourceOutline[] {
  let documents = cache.get(base);
  if (!documents) {
    documents = new Map();
    cache.set(base, documents);
  }

  const existing = documents.get(documentPath);

  if (existing) {
    return existing;
  }

  const root = base.documents.has(documentPath) ? base.xml.get(documentPath)?.root : undefined;
  const outlines = root && sourceChild(root, "Outlines");
  // Page IDs and bookmark names are document-local; never resolve against another DocBody.
  const pages = new Map(
    base.pages.filter(page => page.documentPath === documentPath).map(page => [page.id, page.path])
  );
  const bookmarks = root
    ? readBookmarks(root, pages)
    : new Map<string, OFDSourceDestination | undefined>();
  const result = Object.freeze(
    outlines
      ? sourceChildren(outlines, "OutlineElem").map(node => readNode(node, pages, bookmarks))
      : []
  );
  documents.set(documentPath, result);
  return result;
}

/**
 * Reads standard bookmark destinations independently of whether an outline refers to them.
 * @param base - Retained source graph.
 * @param documentPath - Owning Document entry.
 * @returns Document-local bookmarks, including unresolved or duplicate names.
 */
export function readSourceBookmarks(
  base: SourceBase,
  documentPath: string
): ReadonlyMap<string, OFDSourceDestination | undefined> {
  const root = base.documents.has(documentPath) ? base.xml.get(documentPath)?.root : undefined;
  const pages = new Map(
    base.pages.filter(page => page.documentPath === documentPath).map(page => [page.id, page.path])
  );
  return root ? readBookmarks(root, pages) : new Map();
}

/**
 * Keeps duplicate names unresolved instead of choosing an arbitrary bookmark.
 * @param root - Document root.
 * @param pages - Document page lookup.
 * @returns Resolved destinations indexed by exact bookmark name.
 */
function readBookmarks(
  root: SourceElement,
  pages: ReadonlyMap<string, string>
): ReadonlyMap<string, OFDSourceDestination | undefined> {
  const result = new Map<string, OFDSourceDestination | undefined>();
  const container = sourceChild(root, "Bookmarks");

  for (const bookmark of container ? sourceChildren(container, "Bookmark") : []) {
    const name = bookmark.attributes.get("Name")?.value;
    if (name === undefined) {
      continue;
    }
    if (result.has(name)) {
      result.set(name, undefined);
      continue;
    }
    try {
      const dest = sourceChild(bookmark, "Dest");
      result.set(name, dest ? readSourceDestination(dest, pages) : undefined);
    } catch {
      result.set(name, undefined);
    }
  }
  return result;
}

/**
 * Resolves only local click navigation; external and media actions are not executed by an outline read.
 * @param node - Outline element.
 * @param pages - Owning document pages.
 * @param bookmarks - Owning document bookmarks.
 * @returns Immutable native entry with its actual descendants.
 */
function readNode(
  node: SourceElement,
  pages: ReadonlyMap<string, string>,
  bookmarks: ReadonlyMap<string, OFDSourceDestination | undefined>
): OFDSourceOutline {
  let destination: OFDSourceDestination | undefined;
  let unavailable: OFDSourceOutline["unavailable"] = "no-target";

  try {
    const actions = sourceChild(node, "Actions");
    for (const action of actions ? sourceChildren(actions, "Action") : []) {
      unavailable = "unsupported-action";
      if (action.attributes.get("Event")?.value !== "CLICK") {
        continue;
      }

      const goto = sourceChild(action, "Goto");

      if (!goto) {
        continue;
      }

      unavailable = "invalid-target";
      const dest = sourceChild(goto, "Dest");
      const bookmark = sourceChild(goto, "Bookmark");

      if (!!dest === !!bookmark) {
        break;
      }

      destination = dest
        ? readSourceDestination(dest, pages)
        : bookmarks.get(bookmark!.attributes.get("Name")?.value ?? "");
      break;
    }
  } catch {
    unavailable = "invalid-target";
  }
  return Object.freeze({
    title: node.attributes.get("Title")?.value ?? "",
    expanded: !["false", "0"].includes(node.attributes.get("Expanded")?.value ?? "true"),
    children: Object.freeze(
      sourceChildren(node, "OutlineElem").map(child => readNode(child, pages, bookmarks))
    ),
    ...(destination ? { destination } : { unavailable })
  });
}
