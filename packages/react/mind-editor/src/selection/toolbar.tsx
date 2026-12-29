import {useLayoutEffect, useRef, useState} from "react";
import {createPortal} from "react-dom";
import {QuireToolbar} from "@quirekit/ui-react";
import {mindEditorAnnotationSelectionToolbar, mindEditorSelectionPosition, mindEditorSelectionToolbar} from "@quirekit/mind-editor/controls";
import {Quick} from "./quick";
import type {MindControls, MindWorkspaceProps} from "../types";

const renderers = { quickStyle: Quick };

/** @param props - Mounted topic engine and gesture owner. @returns Local toolbar in the engine's translated overlay. */
export function SelectionToolbar(props:MindControls & {compact:boolean} & Pick<MindWorkspaceProps,"selectionFrame"|"canvas"|"panel">) {
  const {engine,canvas,state,panel,t,execute,selectionFrame} = props;
  const root = useRef<HTMLDivElement>(null);
  const [position,place] = useState<ReturnType<typeof mindEditorSelectionPosition>>(null);
  const [pressing, press] = useState(false);
  const visible = !pressing && !state.editingText && !state.composing && (!!state.selectedCount || !!state.selectedAnnotation);
  useLayoutEffect(() => {
    const owner = canvas.current, target = owner?.ownerDocument.defaultView;
    if (!owner || !target) return;
    /** @param event - Drawing gestures own the canvas until release. */
    function start(event:PointerEvent) { if (!root.current?.contains(event.target as Node)) press(true); }
    /** A canceled press also returns control to the selected topics. */
    function release() { press(false); }
    owner.addEventListener("pointerdown",start,true);
    target.addEventListener("pointerup",release);
    target.addEventListener("pointercancel",release);
    return () => {
      owner.removeEventListener("pointerdown",start,true);
      target.removeEventListener("pointerup",release);
      target.removeEventListener("pointercancel",release);
    };
  },[canvas]);
  useLayoutEffect(() => {
    const owner = canvas.current, target = owner?.ownerDocument.defaultView;
    if (!owner || !target || !visible) { place(null); return; }
    let frame = {width:owner.clientWidth,height:owner.clientHeight};
    let size = {width:root.current?.offsetWidth ?? 0,height:root.current?.offsetHeight ?? 0};
    // Pan events only update clamping at the workspace edges. The translated
    // overlay handles the common case without rerendering the full toolbar.
    selectionFrame.current = next => {
      if (next.busy) return;
      const bounds = engine.getSelectionBounds();
      const nextPosition = bounds ? mindEditorSelectionPosition(next,bounds,frame,size) : null;
      place(previous => previous?.left === nextPosition?.left && previous?.top === nextPosition?.top &&
        previous?.maxWidth === nextPosition?.maxWidth ? previous : nextPosition);
    };
    selectionFrame.current(engine.getState());
    const observer = new target.ResizeObserver(entries => {
      for (const entry of entries) {
        if (entry.target === owner) frame = entry.contentRect;
        else size = entry.contentRect;
      }
      selectionFrame.current?.(engine.getState());
    });
    observer.observe(owner);
    if (root.current) observer.observe(root.current);
    return () => { selectionFrame.current = null; observer.disconnect(); };
  },[engine,selectionFrame,canvas,visible,!!position]);
  const overlay = position && engine.getOverlay();
  if (!overlay || !visible || !position) return null;
  const items = state.selectedAnnotation ? mindEditorAnnotationSelectionToolbar(state,true,t) : mindEditorSelectionToolbar(state,true,t,panel);
  return createPortal(<div ref={root} className="qk-mind-editor__selection-toolbar" style={position}
    onMouseDown={event => event.stopPropagation()} onPointerDown={event => event.stopPropagation()}
    onClick={event => event.stopPropagation()} onDoubleClick={event => event.stopPropagation()}>
    <QuireToolbar label={t("selectionToolbar")} items={items} variant="elevated" align="start" preserveFocus overflow="collapse" popupPresentation={props.compact ? "bottom" : "anchored"}
      renderers={renderers} context={props}
      onExecute={event => execute(event.value,event.payload)}/>
  </div>,overlay);
}
