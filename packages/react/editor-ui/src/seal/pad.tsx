import { useLayoutEffect, useRef, type PointerEvent } from "react";
import { paintSignatureStrokes } from "@quirekit/seal/browser";
import type { PadProps } from "./types";

/** @param event - Captured sample in CSS pixels. @returns Pad coordinates in millimetres. */
function sample(event: PointerEvent<HTMLCanvasElement>) {
  const r = event.currentTarget.getBoundingClientRect();
  return { x:Math.max(0,Math.min(120,(event.clientX-r.left)*120/r.width)), y:Math.max(0,Math.min(45,(event.clientY-r.top)*45/r.height)),
    pressure:event.pointerType === "pen" && event.pressure > 0 ? event.pressure : .5 };
}

/** @param props - Controlled stroke sequence. @returns A single-pointer drawing surface that publishes only complete strokes. */
export function EditorSignaturePad({value,color,label,disabled,onChange}: PadProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawing = useRef<{id:number; points:ReturnType<typeof sample>[]} | null>(null);
  /** Paint at the library's physical size independently of responsive CSS scaling. */
  function paint() {
    const context = canvas.current?.getContext("2d");
    if (!context) return;
    context.setTransform(8,0,0,8,0,0);
    context.clearRect(0,0,120,45);
    paintSignatureStrokes(context,drawing.current ? [...value, drawing.current] : value,{color});
  }
  useLayoutEffect(() => {
    if (disabled) drawing.current = null;
    paint();
  },[value,color,disabled]);
  const move = (event: PointerEvent<HTMLCanvasElement>) => {
    const stroke = drawing.current;
    if (!stroke || stroke.id !== event.pointerId) return;
    const next = sample(event), last = stroke.points.at(-1);
    if (last?.x !== next.x || last.y !== next.y) stroke.points.push(next);
    paint();
  };
  const cancel = (event: PointerEvent<HTMLCanvasElement>) => {
    if (event.pointerId !== drawing.current?.id) return;
    drawing.current = null;
    paint();
  };
  return <canvas ref={canvas} width={960} height={360} aria-label={label} aria-disabled={!!disabled}
    className="qk-editor-signature-pad"
    onPointerDown={event => {
      if (disabled || event.button !== 0 || drawing.current) return;
      event.preventDefault();
      event.currentTarget.setPointerCapture(event.pointerId);
      drawing.current = {id:event.pointerId,points:[sample(event)]};
      paint();
    }} onPointerMove={move} onPointerCancel={cancel} onLostPointerCapture={cancel} onPointerUp={event => {
      if (event.pointerId !== drawing.current?.id || disabled) return;
      move(event);
      const {points} = drawing.current;
      drawing.current = null;
      onChange([...value,{points}]);
    }} />;
}
