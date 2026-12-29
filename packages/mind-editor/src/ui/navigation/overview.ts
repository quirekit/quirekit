import type { MindMapEditorState, MindMapOverview } from "@quirekit/mind-map-simple";
import { mindComposingKey } from "./keys";
import type { MindOverviewOwner } from "./types";

/** @param map - Captured geometry. @param state - Active translation and zoom. @returns World-space canvas bounds. */
export function mindOverviewViewport(map: Pick<MindMapOverview,"viewportWidth"|"viewportHeight"> | undefined,state: MindMapEditorState) {
  return {x:-state.x / state.scale,y:-state.y / state.scale,
    width:(map?.viewportWidth ?? 0) / state.scale,height:(map?.viewportHeight ?? 0) / state.scale};
}

/**
 * @param map - One layout or zoom capture, reused while panning.
 * @param state - First viewport at this scale.
 * @returns A stable SVG projection and two bounded path elements for the whole outline.
 */
export function projectMindOverview(map: MindMapOverview,state: MindMapEditorState) {
  const {bounds,topics,viewportWidth,viewportHeight} = map;
  const rect = mindOverviewViewport(map,state);
  const left = Math.min(bounds.x - 40, rect.x), top = Math.min(bounds.y - 40, rect.y);
  const right = Math.max(bounds.x + bounds.width + 40, rect.x+rect.width);
  const bottom = Math.max(bounds.y + bounds.height + 40, rect.y+rect.height);
  /** @param root - Main or secondary topics. @returns All rectangles in this path. */
  function path(root: boolean) {
    return topics.filter(topic => topic.root === root).map(item => `M${item.x} ${item.y}h${item.width}v${item.height}h${-item.width}Z`).join("");
  }
  return {viewportWidth,viewportHeight,viewBox:[left,top,right-left,bottom-top].join(" "),root:path(true),other:path(false)};
}

/** @param owner - Live consumer, including the active view transform. @returns One captured pointer and keyboard navigation. */
export function createMindOverviewNavigation(owner: MindOverviewOwner) {
  let pointer: number | undefined;
  /** @param event - Captured CSS pixels, projected against the fixed minimap viewBox. */
  function move(event: PointerEvent) {
    event.stopPropagation();
    if (pointer !== event.pointerId || owner.blocked) return;
    const matrix = owner.svg?.getScreenCTM();
    if (matrix) {
      const point = new DOMPoint(event.clientX,event.clientY).matrixTransform(matrix.inverse());
      owner.pan({x:point.x,y:point.y});
    }
  }
  return {move,
    /** @param event - Primary pointer only. */
    start(event: PointerEvent) {
      event.stopPropagation();
      if (event.button !== 0 || pointer !== undefined || owner.blocked || !owner.svg) return;
      event.preventDefault(); pointer = event.pointerId;
      owner.svg.setPointerCapture(pointer); owner.svg.focus(); move(event);
    },
    /** @param event - Final pointer position before release. */
    end(event: PointerEvent) {
      event.stopPropagation();
      if (pointer !== event.pointerId) return;
      move(event);
      if (owner.svg?.hasPointerCapture(pointer)) owner.svg.releasePointerCapture(pointer);
      pointer = undefined;
    },
    /** @param event - Lost or cancelled capture. */
    cancel(event: PointerEvent) {
      event.stopPropagation();
      if (pointer === event.pointerId) pointer = undefined;
    },
    /** @param event - Local viewport navigation only. */
    key(event: KeyboardEvent) {
      if (owner.blocked || mindComposingKey(event)) return;
      if (event.key === "Escape") { event.preventDefault(); owner.close(); return; }
      const dx = Number(event.key === "ArrowRight") - Number(event.key === "ArrowLeft");
      const dy = Number(event.key === "ArrowDown") - Number(event.key === "ArrowUp");
      if (!dx && !dy) return;
      event.preventDefault();
      const rect = owner.viewport;
      owner.pan({x:rect.x + rect.width*(.5+dx/10),y:rect.y + rect.height*(.5+dy/10)});
    }
  };
}
