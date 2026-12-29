import type { Editor } from "@quirekit/core";
import { captureBlockMedia } from "../../media/commands";
import type { BlockMediaTarget } from "../../media/types";
import type { BlockMediaContext } from "./types";

/**
 * @param editor - Canonical document and selection.
 * @param viewport - Scroll owner.
 * @param publish - Selected image projection for the framework adapter.
 * @returns Cleanup for all observers and scheduled reads.
 */
export function bindBlockMediaContext(editor: Editor, viewport: HTMLElement, publish: (state: BlockMediaContext | null) => void) {
  let target: BlockMediaTarget | null = null, state: BlockMediaContext | null = null;
  let scrollLeft = 0, scrollTop = 0, editable = editor.isEditable;
  let request: number | undefined, observed: Element | null = null;
  let clip: DOMRect | undefined;
  const owner = viewport.ownerDocument.defaultView ?? window;
  const observer = new ResizeObserver(schedule);

  /** Keep the measured source even while the portal is outside the document viewport. */
  function project() {
    const rect = state?.frame.rect;
    publish(rect && clip && rect.y + rect.height > clip.top && rect.y < clip.bottom &&
      rect.x < clip.right && rect.x + rect.width > clip.left ? state : null);
  }
  /** Only the selected stage is measured, once per frame after HTML projection. */
  function measure() {
    request = undefined;
    const root = target && editor.view.nodeDOM?.(target.pos);
    const stage = root instanceof HTMLElement ? root.querySelector<HTMLElement>("[data-block-media-stage]") : null;
    if (!target || !root || !stage) { state = null; publish(null); return; }
    const rect = stage.getBoundingClientRect();
    scrollLeft = viewport.scrollLeft;
    scrollTop = viewport.scrollTop;
    clip = viewport.getBoundingClientRect();
    state = { target, compact:clip.width <= 560, maximumWidth: root.parentElement?.clientWidth ?? viewport.clientWidth,
      frame: {rect: { x:rect.left,y:rect.top,width:rect.width,height:rect.height }, rotation:0} };
    project();
    if (observed !== stage) { observer.disconnect(); observer.observe(stage); observer.observe(viewport); observed = stage; }
  }
  /** Editing ordinary text should not queue any geometry reads. */
  function schedule() { if (target && request === undefined) request = owner.requestAnimationFrame(measure); }
  /** Translate the retained client frame without measuring the atom during scroll. */
  function scroll() {
    if (!state) return;
    const {frame} = state, {rect} = frame;
    state = { ...state, frame: {...frame, rect: {...rect,
      x:rect.x + scrollLeft - viewport.scrollLeft, y:rect.y + scrollTop - viewport.scrollTop}} };
    scrollLeft = viewport.scrollLeft;
    scrollTop = viewport.scrollTop;
    project();
  }
  /** Keep the gesture identity stable until a source, selection or permission change. */
  function sync() {
    const next = captureBlockMedia(editor);
    if (next?.doc === target?.doc && next?.pos === target?.pos && editable === editor.isEditable) return;
    editable = editor.isEditable;
    target = next;
    if (next && editable) viewport.style.setProperty("--qk-block-selection-fill", "transparent");
    else viewport.style.removeProperty("--qk-block-selection-fill");
    if (next) schedule();
    else {
      observer.disconnect();
      observed = null;
      state = null;
      publish(null);
      if (request !== undefined) owner.cancelAnimationFrame(request);
      request = undefined;
    }
  }
  /** @param event - The node's pointer handler has already selected the right-clicked atom. */
  function context(event: MouseEvent) {
    if (!editor.isEditable || !(event.target instanceof Element) || !event.target.closest("[data-qk-block-media]")) return;
    event.preventDefault();
    sync();
    schedule();
  }

  editor.on("transaction", sync);
  editor.on("update", sync);
  viewport.addEventListener("scroll", scroll, { passive:true });
  viewport.addEventListener("contextmenu", context);
  owner.addEventListener("resize", schedule);
  sync();
  return () => {
    viewport.style.removeProperty("--qk-block-selection-fill");
    observer.disconnect();
    editor.off("transaction", sync);
    editor.off("update", sync);
    viewport.removeEventListener("scroll", scroll);
    viewport.removeEventListener("contextmenu", context);
    owner.removeEventListener("resize", schedule);
    if (request !== undefined) owner.cancelAnimationFrame(request);
  };
}
