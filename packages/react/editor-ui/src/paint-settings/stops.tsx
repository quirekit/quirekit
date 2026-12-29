import { useMemo, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import type { DrawingGradient } from "@quirekit/drawing-geometry";
import {
  addPaintStop, editPaintStop, minimumPaintStops, movePaintStopKey, paintGradientImage, paintMessage, paintOpacity, paintStopPosition, paintTransparency, removePaintStop,
  type PaintLocale, type PaintStopEdit
} from "@quirekit/editor-ui/paint-settings";
import { QuireIcon, QuireIconButton } from "@quirekit/ui-react";
import { PaintColor, PaintNumber } from "./fields";

/** @param props - Gradient and its owner. @returns Color bar with draggable stops and the fields of the chosen one. */
export function PaintStops({ locale, gradient, disabled, onChange }:
  { locale: PaintLocale; gradient: DrawingGradient; disabled: boolean; onChange: (stops: DrawingGradient["stops"]) => void }) {
  // A held stop moves here only; letting go changes the gradient, so that one drag is one change.
  const [held, hold] = useState<DrawingGradient["stops"]>(), stops = held ?? gradient.stops;
  const [chosen, choose] = useState(0), bar = useRef<HTMLDivElement>(null);
  const active = Math.min(chosen, stops.length - 1), stop = stops[active]!;
  const image = useMemo(() => paintGradientImage({ ...gradient, stops, type: "linear", angle: 0, scaled: false }, 256, 1), [gradient, stops]);
  /** @param edit - Changed stops. */
  function apply(edit: PaintStopEdit): void {
    choose(edit.active);
    if (edit.stops !== stops) onChange(edit.stops);
  }
  /** @param change - Changed properties of the active stop. */
  function edit(change: Partial<DrawingGradient["stops"][number]>): void { apply(editPaintStop(stops, active, change)); }
  /** @param event - Pointer over the bar. @returns Its position on the bar. */
  function locate(event: { readonly clientX: number }): number { return paintStopPosition(event.clientX, bar.current!.getBoundingClientRect()); }
  /** @param event - Pointer that holds a stop. */
  function drag(event: PointerEvent): void {
    if (!held) return;
    const position = locate(event);
    if (position === stop.position) return;
    const next = editPaintStop(held, active, { position });
    choose(next.active);
    hold(next.stops);
  }
  /** Lets go of a stop. */
  function release(): void {
    hold(undefined);
    if (held && held !== gradient.stops) onChange(held);
  }
  return <div className="qk-paint">
    <div ref={bar} className="qk-paint__bar" title={paintMessage(locale, "stopsHelp")} onClick={event => !disabled && event.target === event.currentTarget && apply(addPaintStop(stops, locate(event)))}>
      <i style={{ backgroundImage: image }} />
      {stops.map((item, index) => <button key={index} type="button" className="qk-paint__stop" disabled={disabled} aria-pressed={index === active}
        aria-label={`${paintMessage(locale, "stop")} ${index + 1}, ${Math.round(item.position * 100)}%`}
        style={{ left: `${item.position * 100}%`, "--qk-paint-stop": item.color } as CSSProperties}
        onPointerDown={event => { choose(index); hold(stops); event.currentTarget.setPointerCapture(event.pointerId); }}
        onPointerMove={drag} onPointerUp={release} onPointerCancel={() => hold(undefined)} onFocus={() => held || choose(index)}
        onKeyDown={event => {
          const next = movePaintStopKey(stops, active, event.key);
          if (!next) return;
          event.preventDefault();
          apply(next);
        }} />)}
    </div>
    <div className="qk-paint__line">
      <PaintColor label={paintMessage(locale, "color")} value={stop.color} disabled={disabled} onChange={color => edit({ color })} />
      <PaintNumber label={paintMessage(locale, "position")} value={Math.round(stop.position * 100)} min={0} max={100} disabled={disabled} onChange={value => edit({ position: value / 100 })} />
      <PaintNumber label={paintMessage(locale, "transparency")} value={paintTransparency(stop.opacity)} min={0} max={100} disabled={disabled} onChange={value => edit({ opacity: paintOpacity(value) })} />
      <QuireIconButton label={paintMessage(locale, "removeStop")} size="sm" variant="ghost" disabled={disabled || stops.length <= minimumPaintStops}
        onClick={() => apply(removePaintStop(stops, active))}><QuireIcon name="trash" /></QuireIconButton>
    </div>
  </div>;
}
