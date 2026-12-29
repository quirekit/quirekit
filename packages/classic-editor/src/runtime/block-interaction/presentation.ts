import type { QuireEditor } from "@quirekit/core";
import type { Node as PMNode } from "@quirekit/pm";
import { quireBlockHandleWidth } from "@quirekit/ui/shared";
import { placeEditorUIBlockRail } from "@quirekit/editor-ui/block-rail";
import { projectEditorUIAnchoredOverlayAnchor } from "@quirekit/editor-ui/controls";
import type { ClassicEditorBlockPresentation } from "../../types";
import type { ClassicBlockOccurrence } from "./types";

/** Alignment commands and indentation share one compact block submenu. */
export const classicBlockAlignmentLabel = { "zh-CN": "对齐与缩进", en: "Alignment and indentation" } as const;

/** Gap between the handle and the block's text edge. */
const railInset = 8;
/** Height of the rail row, matching its stylesheet. */
const railHeight = 26;
/** Space the handle occupies left of the block, including its inset. */
const railWidth = quireBlockHandleWidth + railInset;
/** Extra space taken by the insert button on an empty paragraph. */
const railInsertWidth = 26;

/** Marks of blocks whose node type alone identifies them. */
const nodePresentations: Readonly<Record<string, ClassicEditorBlockPresentation>> = {
  bulletList: { icon: "listBullet", tone: "indigo" }, orderedList: { icon: "listNumbered", tone: "indigo" },
  blockquote: { icon: "textQuote", tone: "blue" }, codeBlock: { icon: "codeXml", tone: "green" },
  horizontalRule: { icon: "horizontalRule", tone: "orange" }
};

/** @param node - Hovered block. @returns Mark readable from the node type alone. */
function resolveNodePresentation(node: PMNode): ClassicEditorBlockPresentation {
  if (node.type.name === "heading") return { badge: `H${String(node.attrs.level)}`, tone: "blue" };
  if (node.type.spec.tableRole === "table") return { icon: "table", tone: "teal" };
  return nodePresentations[node.type.name] ?? (node.isTextblock ? { icon: "type", tone: "blue" } : { icon: "layers", tone: "neutral" });
}

/** @param node - Hovered block. @param mark - Semantic identity from the document profile.
 * @returns Shared presentation, including the empty paragraph launcher. */
export function classicBlockMark(node: PMNode, mark?: ClassicEditorBlockPresentation | null) {
  return { ...(mark ?? resolveNodePresentation(node)), empty: node.type.name === "paragraph" && node.content.size === 0 };
}

/** @param editor - Owner of the current page geometry. @param current - Hovered page fragment.
 * @param host - Unzoomed content layer. @param empty - Include the insertion launcher.
 * @returns Document-local rail coordinates and a client-space menu anchor. */
export function classicBlockPosition(editor: QuireEditor, current: ClassicBlockOccurrence, host: HTMLElement, empty: boolean) {
  const rect = current.fragment.rect;
  const corridor = railWidth + (empty ? railInsertWidth : 0);
  const anchor = { x: rect.x - corridor, y: rect.y,
    rects: [{ x: rect.x - corridor, y: rect.y, width: corridor, height: rect.height }] };
  // Only align with the first line if this page fragment actually contains it.
  const text = current.block.node.isTextblock;
  const line = text ? editor.view.coordsAtPos(current.block.from + 1) : null;
  const firstLine = line && line.top >= rect.y && line.bottom <= rect.y + rect.height
    ? { y:line.top, height:line.bottom - line.top } : null;
  const rail = placeEditorUIBlockRail({block:rect, firstLine, contentLeft:rect.x,
    kind:text ? "text" : "object", railHeight, inset:railInset});
  const point = projectEditorUIAnchoredOverlayAnchor({x:rail.right, y:rail.top},host);
  return {host, anchor, style:{left:point.x+"px", top:point.y+"px"}};
}
