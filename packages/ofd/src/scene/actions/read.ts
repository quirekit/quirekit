import { readOFDActionRegion } from "../../action/region/read";
import { readSourceDestination } from "../../preservation/navigation/destination";
import type { OFDSourceDestination } from "../../preservation/navigation/types";
import type { OFDSourceDocument } from "../../preservation/source";
import { ofdNamespace, sourceChild, sourceChildren } from "../../preservation/xml/parse";
import type { SourceElement } from "../../preservation/xml/types";
import type { OFDSceneClickAction } from "../types";
import type { SceneResources } from "../read/types";
import { readMediaAction } from "./media";

const pagesBySource = new WeakMap<OFDSourceDocument, Map<string, Map<string, string>>>();
const bookmarksBySource = new WeakMap<OFDSourceDocument, Map<string, ReadonlyMap<string, OFDSourceDestination | undefined>>>();

/** Reads only the actions whose activation belongs to this owner.
 * @param graphic - Document, page or native drawing declaration.
 * @param event - Owner's native trigger.
 * @param resources - Resource dictionaries visible to the owner.
 * @param source - Current immutable package.
 * @param documentPath - Owning Document.xml part.
 * @param report - Reports malformed or unsupported actions without changing the drawing.
 * @returns Supported actions with the file's ordering and activation geometry.
 */
export function readSceneActions(
  graphic: SourceElement,
  event: "DO" | "PO" | "CLICK",
  resources: SceneResources,
  source: OFDSourceDocument,
  documentPath: string,
  report: (message: string) => void
): readonly OFDSceneClickAction[] | undefined {
  const container = sourceChild(graphic, "Actions");
  if (!container) return;

  const actions: OFDSceneClickAction[] = [];
  for (const action of sourceChildren(container, "Action")) {
    if (action.attributes.get("Event")?.value !== event) continue;

    // Read the region before admitting a target, so a malformed region cannot widen the action.
    try {
      const region = sourceChild(action, "Region");
      const areas = region && readOFDActionRegion(region);
      const targets = action.children.filter(child => child !== region);
      const target = targets.length === 1 && readTarget(targets[0]!, source, documentPath, resources);
      if (target) {
        actions.push(Object.freeze(areas ? { ...target, region: areas } : target));
      } else {
        report(event === "CLICK" ? "图元的点击动作缺少有效目标或需要扩展阅读能力。" : event + " 打开动作缺少有效目标。");
      }
    } catch (error) {
      report(error instanceof Error ? error.message : "无法读取图元动作。");
    }
  }
  return actions.length ? Object.freeze(actions) : undefined;
}

/** @param element - Single native action target.
 * @param source - Current immutable package.
 * @param documentPath - Document whose local IDs and names are visible.
 * @param resources - Local resource declarations for media targets.
 * @returns Action payload supported by the fixed-layout reader.
 */
function readTarget(
  element: SourceElement,
  source: OFDSourceDocument,
  documentPath: string,
  resources: SceneResources
): OFDSceneClickAction | undefined {
  if (element.namespace !== ofdNamespace) return;

  switch (element.localName) {
    case "Sound":
    case "Movie":
      return readMediaAction(element, source, documentPath, resources);
    case "Goto": {
      const dest = sourceChild(element, "Dest");
      const bookmark = sourceChild(element, "Bookmark");
      if (!!dest === !!bookmark) return;
      const destination = dest
        ? readSourceDestination(dest, documentPages(source, documentPath))
        : documentBookmarks(source, documentPath).get(bookmark?.attributes.get("Name")?.value ?? "");
      return destination && { type: "goto", destination };
    }
    case "URI": {
      const uri = element.attributes.get("URI")?.value.trim();
      const base = element.attributes.get("Base")?.value.trim();
      return uri ? { type: "uri", uri, ...(base ? { base } : {}) } : undefined;
    }
    case "GotoA": {
      const attachmentId = element.attributes.get("AttachID")?.value.trim();
      const newWindow = element.attributes.get("NewWindow")?.value.trim() ?? "true";
      if (!attachmentId || !["true", "false", "1", "0"].includes(newWindow)) return;
      return { type: "goto-attachment", documentPath, attachmentId, newWindow: newWindow === "true" || newWindow === "1" };
    }
  }
}

/** Indexes page IDs once per snapshot and removes ambiguous duplicate IDs.
 * @param source - Current immutable package.
 * @param documentPath - Document to resolve.
 * @returns Document-local page paths.
 */
function documentPages(source: OFDSourceDocument, documentPath: string): ReadonlyMap<string, string> {
  let documents = pagesBySource.get(source);
  if (!documents) {
    documents = new Map();
    const duplicates = new Map<string, Set<string>>();
    for (const page of source.pages) {
      let pages = documents.get(page.documentPath);
      if (!pages) {
        documents.set(page.documentPath, pages = new Map());
        duplicates.set(page.documentPath, new Set());
      }
      const id = page.id.trim();
      const ambiguous = duplicates.get(page.documentPath)!;
      if (pages.has(id)) {
        pages.delete(id);
        ambiguous.add(id);
      } else if (!ambiguous.has(id)) {
        pages.set(id, page.path);
      }
    }
    pagesBySource.set(source, documents);
  }
  return documents.get(documentPath) ?? new Map();
}

/** @param source - Current immutable package.
 * @param documentPath - Document to resolve.
 * @returns Standard bookmark destinations cached for this snapshot and document.
 */
function documentBookmarks(
  source: OFDSourceDocument,
  documentPath: string
): ReadonlyMap<string, OFDSourceDestination | undefined> {
  let documents = bookmarksBySource.get(source);
  if (!documents) bookmarksBySource.set(source, documents = new Map());
  let bookmarks = documents.get(documentPath);
  if (!bookmarks) {
    bookmarks = source.readBookmarks(documentPath);
    documents.set(documentPath, bookmarks);
  }
  return bookmarks;
}
