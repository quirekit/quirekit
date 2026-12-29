import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { QuireIcon, QuireToolbar, type QuireToolbarProps, useQuireKitLocale } from "@quirekit/ui-react";
import { objectHandles, objectCursor, previewDrawingGesture } from "@quirekit/editor-ui/controls";
import type { DrawingFrame } from "@quirekit/drawing-geometry";
import type { FrameProps, SelectionProps } from "./types";

/** @param props - Feature-owned tools. @returns The shared selection-preserving toolbar for an object. */
export function EditorUIObjectToolbar({className,...props}: QuireToolbarProps) {
  return <QuireToolbar variant="elevated" align="start" sizing="units" scrollbar="hidden" {...props}
    className={className ? `qk-object-action-bar ${className}` : "qk-object-action-bar"} preserveFocus />;
}

/** @param props - Rotation and enabled handle types. @returns Visual selection over the owning frame. */
export function EditorUIObjectSelection({locale,rotation=0,dashed,resizable=true,rotatable,objectLabel,onPress}: SelectionProps) {
  const language = useQuireKitLocale(), en = (locale ?? language).startsWith("en");
  const label = objectLabel ?? (en ? "object" : "对象");
  return <div className="qk-object-selection" data-group-member={dashed || undefined}>
    {resizable && objectHandles.map(h => <button type="button" key={h.value} className="qk-object-selection__handle"
      aria-label={en ? "Resize "+label+" ("+h.value+")" : "缩放"+label+h.label} data-resize-handle={h.value}
      style={{left:h.x*100+"%",top:h.y*100+"%",cursor:objectCursor(h.angle,rotation)}}
      onPointerDown={event => {if (!event.button) {event.stopPropagation(); onPress(h.value,event);}}} />)}
    {rotatable && <button type="button" className="qk-object-selection__rotate" data-rotate-handle
      aria-label={(en ? "Rotate " : "旋转")+label} onPointerDown={event => {
        if (!event.button) {event.stopPropagation(); onPress("rotate",event);}
      }}><QuireIcon name="rotateCw" size={12} /></button>}
  </div>;
}

/** @param props - Client-space object and immutable ownership token. @returns A captured, cancellable geometry interaction. */
export function EditorUIObjectFrame(props: FrameProps) {
  const { identity, viewport, frame, portalTarget, onResize, onRotate, onPreview } = props;
  const cancel = useRef<(() => void) | null>(null);
  const [preview, setPreview] = useState<DrawingFrame|null>(null);
  useLayoutEffect(() => () => cancel.current?.(),[identity,viewport,portalTarget]);
  const start: SelectionProps["onPress"] = (handle, event) => {
    event.preventDefault();
    cancel.current?.();
    const el: HTMLButtonElement = event.currentTarget;
    const id = event.pointerId, doc = el.ownerDocument;
    const gesture = {handle, frame, point:{x:event.clientX,y:event.clientY}};
    const project = (e: PointerEvent) => previewDrawingGesture(gesture,e,props.maximumWidth,props.lockAspectRatio);
    const controller = new AbortController(), signal = controller.signal;
    const stop = () => {
      controller.abort();
      if (el.hasPointerCapture(id)) el.releasePointerCapture(id);
      cancel.current = null;
      setPreview(null);
      onPreview?.(null);
    };
    cancel.current = stop;
    el.setPointerCapture(id);
    el.addEventListener("pointermove", e => {
      if (id !== e.pointerId) return;
      const next = project(e);
      setPreview(next);
      onPreview?.(next);
    },{signal});
    el.addEventListener("pointerup", e => {
      if (id !== e.pointerId) return;
      const next = project(e);
      stop();
      if (handle === "rotate") {
        if (next.rotation !== frame.rotation) onRotate?.(next);
      } else if (next.rect.width !== frame.rect.width || next.rect.height !== frame.rect.height) onResize(next);
    },{signal});
    for (const type of ["pointercancel","lostpointercapture"] as const) el.addEventListener(type,e => { if (e.pointerId === id) stop(); },{signal});
    doc.addEventListener("keydown", e => { if (e.key === "Escape") stop(); },{signal,capture:true});
    viewport.addEventListener("scroll",stop,{signal,passive:true});
    doc.defaultView?.addEventListener("resize",stop,{signal});
  };
  const { rect, rotation } = preview ?? frame;
  const origin = portalTarget?.getBoundingClientRect();
  const box = <div data-editor-object-frame className="qk-editor-object-frame" data-local={!!portalTarget || undefined} style={{left:rect.x-(origin?.left ?? 0),top:rect.y-(origin?.top ?? 0),
    width:rect.width,height:rect.height,transform:"rotate("+rotation+"deg)"}}>
    <EditorUIObjectSelection locale={props.locale} rotation={rotation} rotatable={!!props.rotatable} {...props.objectLabel && {objectLabel:props.objectLabel}} onPress={start} />
    {preview && <output className="qk-editor-object-measurement">{rotation !== frame.rotation ? Math.round(rotation)+"°" :
      Math.round(rect.width)+" × "+Math.round(rect.height)+" px"}</output>}
  </div>;
  return createPortal(box, portalTarget ?? viewport.ownerDocument.body);
}
