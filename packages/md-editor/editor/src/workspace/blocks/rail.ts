import { holdQuireDragCursor } from "@quirekit/ui";
import { quireBlockHandleHeight } from "@quirekit/ui/shared";
import { readSourcePresentation, type SourceBlockControls, type SourceBlockRect } from "@quirekit/msfe-core";
import { projectMdLayerRect } from "../../objects/geometry";
import { blockBadge } from "../../vue/blocks/labels";
import { blockTone } from "../../vue/blocks/tones";
import type { MdBlockRail } from "./types";

/**
 * @param controls - Current bounded hit, including the first visual line.
 * @param layer - Document-local overlay that follows scrolling natively.
 * @returns Shared handle, selection and live drag geometry for one source block.
 */
export function mdBlockRail(controls: SourceBlockControls, layer: HTMLElement | undefined): MdBlockRail {
  const { editor, block, rect, firstLine, dragging, pointer, drop } = controls;
  const summary = editor.state.sliceDoc(block.from, Math.min(block.to, block.from + 100));
  const badge = blockBadge(block, summary.slice(0,64));
  // Children in a callout use its outer edge so the handle cannot cover the icon.
  const line = firstLine ?? rect;
  const hit = editor.element.ownerDocument.elementFromPoint(line.left + 1, line.top + line.height / 2);
  const highlight = hit?.closest(".qk-prose-container__body")?.closest("[data-qk-prose-highlight]");
  const edge = highlight ? Math.min(rect.left, highlight.getBoundingClientRect().left) : rect.left;
  const point = projectMdLayerRect(layer, {
    left: Math.max(4, edge - (badge.text ? 70 : 52)),
    top: firstLine ? firstLine.top + (firstLine.height - quireBlockHandleHeight) / 2 : rect.top,
    width: 0, height: 0,
  });
  /** @param box - Client rectangle for this frame. @returns Explicit CSS lengths within the layer. */
  function local(box: SourceBlockRect) {
    const bounds = projectMdLayerRect(layer, box);
    return { left: `${bounds.left}px`, top: `${bounds.top}px`, width: `${bounds.width}px`, height: `${bounds.height}px` };
  }
  return {
    badge, tone: blockTone(badge.icon === "listTask" ? "task" : block.name),
    position: { left: `${point.left}px`, top: `${point.top}px` },
    frame: local(rect), drop: drop && local(drop.rect),
    summary: summary.replace(/\s+/gu, " "),
    ghost: dragging && pointer ? {
      left: `clamp(8px, ${pointer.x + 16}px, calc(100vw - 288px))`,
      top: `clamp(8px, ${pointer.y + 12}px, calc(100vh - 40px))`,
    } : null,
  };
}

/** @param controls - Current drag projection. @returns Cursor release for the owning document. */
export function mdBlockDragCursor(controls: SourceBlockControls): (() => void) | undefined {
  return controls.dragging ? holdQuireDragCursor(controls.editor.element.ownerDocument) : undefined;
}

/** @param controls - Guarded block. @param open - Desired visibility. @returns Whether the IME allows opening. */
export function pinMdBlockMenu(controls: SourceBlockControls, open: boolean): boolean {
  if (open && readSourcePresentation(controls.editor.state).composing) return false;
  controls.pin(open);
  return true;
}
