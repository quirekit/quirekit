import { useLayoutEffect, useRef, useState } from "react";
import { QuireIcon, QuireIconButton } from "@quirekit/ui-react";
import { createMindOverviewNavigation, mindOverviewViewport, projectMindOverview } from "@quirekit/mind-editor/controls";
import type { MindControls } from "../types";

/** @param props - Active document selection and world transform. @returns A synchronized, interactive viewport overview. */
export function Overview({engine,state,t,close,blocked,run}: MindControls) {
  const svg = useRef<SVGSVGElement>(null);
  const [map,setMap] = useState<ReturnType<typeof projectMindOverview>>();
  const viewport = mindOverviewViewport(map,state);
  const latest = useRef({viewport,blocked,run,close});
  useLayoutEffect(() => { latest.current = {viewport,blocked,run,close}; });
  useLayoutEffect(() => {
    if (!blocked) run(instance => { setMap(projectMindOverview(instance.getOverview(),state)); });
  },[engine,blocked,state.geometryVersion,state.scale]);
  const [navigation] = useState(() => createMindOverviewNavigation({
    get svg() { return svg.current; },
    get blocked() { return latest.current.blocked; },
    get viewport() { return latest.current.viewport; },
    close: () => latest.current.close(),
    pan: point => latest.current.run(editor => editor.panTo(point))
  }));
  return <aside className="qk-mind-editor__overview" aria-label={t("overview")}
    onMouseDown={event => event.stopPropagation()} onClick={event => event.stopPropagation()}
    onContextMenu={event => event.stopPropagation()} onKeyDown={event => event.stopPropagation()}>
    <header><strong>{t("overview")}</strong>
      <QuireIconButton inline className="qk-panel-close" label={t("closeOverview")} onClick={close}><QuireIcon name="close"/></QuireIconButton>
    </header>
    <svg ref={svg} viewBox={map?.viewBox ?? "0 0 1 1"} role="application" tabIndex={0} aria-label={t("overviewHint")} aria-disabled={blocked}
      onPointerDown={event => { event.stopPropagation(); navigation.start(event.nativeEvent); }}
      onPointerMove={event => { event.stopPropagation(); navigation.move(event.nativeEvent); }}
      onPointerUp={event => { event.stopPropagation(); navigation.end(event.nativeEvent); }}
      onPointerCancel={event => { event.stopPropagation(); navigation.cancel(event.nativeEvent); }}
      onLostPointerCapture={event => navigation.cancel(event.nativeEvent)} onKeyDown={event => navigation.key(event.nativeEvent)}>
      <path d={map?.other} className="qk-mind-editor__overview-topics"/><path d={map?.root} className="qk-mind-editor__overview-root"/>
      <rect {...viewport} className="qk-mind-editor__overview-viewport"/>
    </svg>
  </aside>;
}
