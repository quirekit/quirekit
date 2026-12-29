import { formatOFDNumber } from "../../../writer/format";
import { clipNumber, clipNumbers, clipUnit } from "../../archive-check/clips/numbers";
import { archivePointTransform } from "../../archive-check/clips/polygon";
import type { ArchiveClipVertex } from "../../archive-check/clips/types";
import { onlyClipAttributes as onlyAttributes } from "../../clipping/filled-path";
import { OFDSourceError } from "../../error";
import { parseSourceBoundary } from "../../model/boundary";
import { ofdNamespace, sourceChild, sourceChildren } from "../../xml/parse";
import type { SourceElement } from "../../xml/types";
import { actionEffect } from "../actions";
import { createArchiveGotoResolver, type ArchiveGotoResolver } from "../targets";
import { addAnnotation, editsFor, parameters } from "./xml";
import type { StaticPlan } from "./types";

const drawings = new Set(["PathObject", "ImageObject", "TextObject", "CompositeObject", "VideoObject"]);
const destinationAttributes = new Set(["PageID", "Type", "Left", "Top", "Right", "Bottom", "Zoom"]);

/**
 * Read only straight segments of a single closed Area. Keep the original decimals for exact
 * comparisons so a nearly horizontal edge cannot pass as a horizontal one.
 * @param region - Explicit activation region of a drawing action.
 * @returns Four corners in source order, without a repeated closing point.
 */
function corners(region: SourceElement): ArchiveClipVertex[] | undefined {
  const area = sourceChild(region, "Area");
  if (region.children.length !== 1 || region.text.trim() || !onlyAttributes(region, [])
    || !area || area.text.trim() || !onlyAttributes(area, ["Start"]) || area.children.length > 5) return;
  const start = clipNumbers(area.attributes.get("Start")?.value, 2) as ArchiveClipVertex;
  const points = [start];
  for (const segment of area.children) {
    if (segment.namespace !== ofdNamespace || segment.children.length || segment.text.trim()) return;
    if (segment.localName === "Close" && segment === area.children.at(-1) && onlyAttributes(segment, [])) break;
    if (segment.localName !== "Line" || !onlyAttributes(segment, ["Point1"])) return;
    points.push(clipNumbers(segment.attributes.get("Point1")?.value, 2) as ArchiveClipVertex);
  }
  const last = points.at(-1)!;
  if (last[0] === start[0] && last[1] === start[1]) points.pop();
  return points.length === 4 ? points : undefined;
}

/**
 * @param owner - Page graphic defining the object coordinate system.
 * @param region - Required explicit activation area, never defaulted to the whole drawing.
 * @returns Page-space Link boundary only when the transformed area is exactly one representable rectangle.
 */
function rectangularBoundary(owner: SourceElement, region: SourceElement): string | undefined {
  try {
    const points = corners(region), transform = archivePointTransform(owner);
    if (!points || !transform) return;
    // After CTM the opposite corners must span both axes. The two other corners must
    // join them along different edges, ruling out crossed paths and collapsed shapes.
    const placed = points.map(([x, y]) => transform(x, y, clipUnit));
    const [x1, y1] = placed[0]!, [x2, y2] = placed[1]!, [x3, y3] = placed[2]!, [x4, y4] = placed[3]!;
    if (x1 === x3 || y1 === y3) return;
    const horizontal = x2 === x3 && y2 === y1 && x4 === x1 && y4 === y3;
    const vertical = x2 === x1 && y2 === y3 && x4 === x3 && y4 === y1;
    if (!horizontal && !vertical) return;

    // Boundary translates the local result once. Reject any loss at the writer's precision.
    const [x, y] = clipNumbers(owner.attributes.get("Boundary")?.value, 4);
    const box = [x! * clipUnit + (x1 < x3 ? x1 : x3), y! * clipUnit + (y1 < y3 ? y1 : y3),
      x1 < x3 ? x3 - x1 : x1 - x3, y1 < y3 ? y3 - y1 : y1 - y3];
    if (box.some(value => value % clipUnit !== 0n || !Number.isSafeInteger(Number(value / clipUnit)))) return;
    const tokens = box.map(value => formatOFDNumber(Number(value / clipUnit) / Number(clipUnit)));
    if (tokens.every((token, i) => clipNumber(token) * clipUnit === box[i])) return tokens.join(" ");
  } catch (error) {
    if (!(error instanceof OFDSourceError)) throw error;
  }
}

/**
 * @param action - Native click action in the original document.
 * @param resolve - Resolver scoped to the original page and bookmark set.
 * @returns Destination facts for a simple action without changing its lexical coordinates.
 */
function destination(action: SourceElement, resolve: ArchiveGotoResolver): Record<string, string> | undefined {
  const effect = actionEffect(action);
  if (effect?.localName !== "Goto" || action.attributes.get("Event")?.value !== "CLICK"
    || !onlyAttributes(action, ["Event"]) || !onlyAttributes(effect, []) || resolve(effect) !== "present") return;
  const dest = effect.children[0]!;
  if (dest.children.length || dest.text.trim()) return;
  if (dest.localName === "Bookmark") {
    if (onlyAttributes(dest, ["Name"])) return { 目标书签: dest.attributes.get("Name")!.value };
    return;
  }
  if ([...dest.attributes.keys()].some(key => !destinationAttributes.has(key))) return;
  return {
    目标页面: dest.attributes.get("PageID")!.value,
    目标位置: JSON.stringify(Object.fromEntries([...dest.attributes].map(([k, v]) => [k, v.value])))
  };
}

/**
 * Keep an existing Link's geometry, ID and drawing. An unconverted Goto remains visible
 * to the strict action check and blocks delivery instead of expanding the hit area.
 * @param plan - Changes to the archival copy.
 * @param path - Original page annotation file.
 * @param appearance - Sole unbound Link appearance in page coordinates.
 * @param resolve - Resolver for this document before any pages are imported.
 * @returns Parameter elements for the original annotation, or no change.
 */
export function freezeLinkPath(plan: StaticPlan, path: string, appearance: SourceElement, resolve: ArchiveGotoResolver): string {
  const owner = sourceChild(appearance, "PathObject");
  if (!owner || appearance.children.length !== 1 || !onlyAttributes(appearance, ["Boundary"])
    || owner.attributes.has("CTM") || sourceChild(owner, "Clips")) return "";
  const groups = sourceChildren(owner, "Actions"), group = groups[0], action = group?.children[0];
  if (!action || !group || groups.length !== 1 || group.children.length !== 1 || group.text.trim()
    || !onlyAttributes(group, []) || sourceChild(action, "Region")) return "";
  const fields = destination(action, resolve);
  if (!fields) return "";
  // The appearance starts in page space. Its path starts in annotation space.
  try {
    const [, , w, h] = clipNumbers(appearance.attributes.get("Boundary")?.value, 4);
    const [x, y, width, height] = clipNumbers(owner.attributes.get("Boundary")?.value, 4);
    if (x !== 0n || y !== 0n || w! <= 0n || h! <= 0n || width !== w || height !== h) return "";
  } catch (error) {
    if (!(error instanceof OFDSourceError)) throw error;
    return "";
  }
  editsFor(plan, path).push({ start: group.outerStart, end: group.outerEnd, value: "" });
  plan.changes.push({ clause: "6.3.3 b", path, message: "已将 1 个图元内跳转转为静态链接注释。" });
  return parameters(fields);
}

/**
 * GB/T 33190 table 61 models a Link as a static appearance and parameter bag. Record the
 * validated destination on that annotation without adding a new drawing action.
 * @param plan - Saved page graph and derived annotations.
 */
export function projectLinks(plan: StaticPlan): void {
  const { base, documentPath } = plan;
  const resolve = createArchiveGotoResolver(base.xml.get(documentPath)!.root, base.pages);
  const date = new Date().toISOString().slice(0, 10);
  for (const page of base.pages) {
    const root = base.xml.get(page.path)!.root;
    const content = sourceChild(root, "Content");
    if (!content) continue;
    const pending = sourceChildren(content, "Layer");
    for (let index = 0; index < pending.length; index++) {
      for (const owner of pending[index]!.children) {
        if (owner.namespace !== ofdNamespace) continue;
        if (owner.localName === "PageBlock") pending.push(owner);
        if (!drawings.has(owner.localName)) continue;
        const group = sourceChild(owner, "Actions");
        if (!group || group.text.trim()) continue;
        const moved = [];
        for (const action of sourceChildren(group, "Action")) {
          const fields = destination(action, resolve);
          const boundary = owner.attributes.get("Boundary")?.value;
          if (!fields || !boundary) continue;
          parseSourceBoundary(boundary);
          const region = sourceChild(action, "Region");
          const box = region ? rectangularBoundary(owner, region) : boundary;
          if (!box) {
            const id = owner.attributes.get("ID")?.value;
            plan.blockers.push({ clause: "6.3.3 b", path: page.path,
              message: `${owner.localName} ID ${id} 的跳转区域 Region 无法无损转换为单个轴对齐矩形，未扩大到图元外框。` });
            continue;
          }
          addAnnotation(plan, page.id, "Link", date, box, fields);
          moved.push(action);
        }
        if (!moved.length) continue;
        for (const item of moved.length === group.children.length ? [group] : moved) {
          editsFor(plan, page.path).push({ start: item.outerStart, end: item.outerEnd, value: "" });
        }
        plan.changes.push({ clause: "6.3.3 b", path: page.path, message: `已将 ${moved.length} 个图元内跳转转为静态链接注释。` });
      }
    }
  }
}
