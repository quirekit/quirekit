import { useLayoutEffect, useState, type RefObject } from "react";
import { outlinePresentation, type MdOutlinePosition, MOBILE_PRESENTATION_QUERY, railStyle, trackMdDock } from "@quirekit/md-editor/controls";

/**
 * @param root - Mounted editor.
 * @param toolbar - Sticky desktop toolbar.
 * @param dock - Fixed touch controls.
 * @param outline - Whether the host requested an outline.
 * @param fixed - Full document layout.
 * @param active - Whether an editing toolbar is present.
 * @param blockControls - Reserve the drag-handle gutter only when those controls are enabled.
 * @param comments - Whether the measured comment rail needs its own column.
 * @param position - Host-configured logical side for the outline.
 * @returns Rail reservations and owner-local adaptive layout.
 */
export function useMdLayout(root: RefObject<HTMLElement | null>, toolbar: RefObject<HTMLElement | null>,
  dock: RefObject<HTMLElement | null>, outline: boolean, fixed: boolean, active: boolean, blockControls: boolean, comments: boolean, position: MdOutlinePosition | undefined) {
  const [mobile, setMobile] = useState(false), [collapsed, collapse] = useState(false);
  const [metrics, setMetrics] = useState({ width: 0, height: 0 });
  const [dockStyle, setDockStyle] = useState<Record<string, string>>();
  useLayoutEffect(() => {
    const element = root.current, bar = toolbar.current, win = element?.ownerDocument.defaultView;
    if (!element || !win) return;
    const query = win.matchMedia(MOBILE_PRESENTATION_QUERY);
    /** The same touch breakpoint controls the toolbar, editor proxy and code selectors. */
    function update(): void { setMobile(query.matches); }
    update();
    query.addEventListener("change", update);
    const observer = new win.ResizeObserver(() => {
      const width = element.getBoundingClientRect().width, height = bar?.getBoundingClientRect().height ?? 0;
      setMetrics(old => old.width === width && old.height === height ? old : { width, height });
    });
    observer.observe(element); if (bar) observer.observe(bar);
    return () => { observer.disconnect(); query.removeEventListener("change", update); };
  }, [root, toolbar]);
  useLayoutEffect(() => {
    if (fixed && mobile && active && root.current && dock.current) return trackMdDock(root.current, dock.current, setDockStyle);
  }, [dock, root, fixed, mobile, active]);
  const presentation = outlinePresentation(metrics.width, comments, fixed && !mobile && outline, collapsed, position);
  const rails = railStyle({ blockControls, outline: presentation.mode, outlinePosition: presentation.position, comments, toolbarHeight: metrics.height });
  return { mobile, width: metrics.width, presentation, rails, collapse, dockStyle: fixed ? dockStyle : undefined };
}
