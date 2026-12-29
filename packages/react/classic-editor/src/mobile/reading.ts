import { applyClassicVisualFrame, classicPinchTarget, type ClassicEditorUiControllerRuntime, type createClassicEditorStageController, createClassicMobileSelection, observeClassicPinch } from "@quirekit/classic-editor/shared";
import type { Editor } from "@quirekit/core-react";

/**
 * @param editor - Current session, retained through size changes.
 * @param viewport - Scroll owner outside the document and companion columns.
 * @param ui - Touch-specific reading preferences.
 * @param stage - Layout and scaling shared with the desktop view.
 * @param en - Handle labels.
 * @returns Cleanup for compact layout, scroll ownership, gestures and touch selection.
 */
export function bindMobileReading(editor:Editor, viewport:HTMLElement, ui:ClassicEditorUiControllerRuntime,
  stage:ReturnType<typeof createClassicEditorStageController>, en:boolean) {
  const root = viewport.closest<HTMLElement>(".qk-editor-workspace")!;
  const ownerDocument = root.ownerDocument;
  const win = ownerDocument.defaultView!;
  // Theme providers may use display:contents. The first box outside the shell is the size owner.
  let host = root.parentElement!;
  while (host.parentElement && win.getComputedStyle(host).display === "contents") host = host.parentElement;
  let frame = 0;
  root.classList.add("qk-classic-editor");
  const overlay = viewport.closest<HTMLElement>(".qk-editor-workspace__center")!;
  overlay.classList.add("qk-classic-editor__center");

  /** Reuse physical body bounds without revisiting the document or changing page layout. */
  function measure() {
    frame = 0;
    if (!applyClassicVisualFrame(root,host) || !viewport.clientWidth || editor.isDestroyed) return;
    stage.schedule();
    if (editor.isFocused) editor.view.scrollToSelection();
  }
  /** Coalesce viewport and keyboard events. Scrolling itself never changes the layout. */
  function schedule() { if (!frame) frame = win.requestAnimationFrame(measure); }
  const observer = new ResizeObserver(schedule);
  observer.observe(host);
  win.visualViewport?.addEventListener("resize",schedule);
  win.visualViewport?.addEventListener("scroll",schedule);
  ui.setZoomMode("fit-content");
  measure();
  const releaseTouch = createClassicMobileSelection({editor, ownerDocument, locale:en ? "en" : "zh-CN"},
    {root, workspaceViewport:viewport, documentOverlayHost:overlay});
  const releasePinch = observeClassicPinch(viewport, () => classicPinchTarget(ui, stage));
  return () => {
    observer.disconnect();
    win.visualViewport?.removeEventListener("resize",schedule);
    win.visualViewport?.removeEventListener("scroll",schedule);
    releasePinch();
    releaseTouch();
    win.cancelAnimationFrame(frame);
    root.classList.remove("qk-classic-editor");
    overlay.classList.remove("qk-classic-editor__center");
    delete root.dataset.layout;
    delete root.dataset.qkScrollBoundary;
    delete viewport.dataset.scrollAxis;
    viewport.scrollLeft = 0;
    for (const key of ["reading-scale","visual-top","visual-height"]) root.style.removeProperty("--qk-classic-" + key);
  };
}
