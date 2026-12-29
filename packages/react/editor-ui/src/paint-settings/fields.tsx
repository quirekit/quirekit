import { useEffect, useState } from "react";
import { readPaintColor } from "@quirekit/editor-ui/paint-settings";
import { QuireColorPicker, QuireField, QuireInputNumber } from "@quirekit/ui-react";
import type { PaintColorProps, PaintNumberProps } from "./types";

/** @param props - Bounds and value. @returns Number field that leaves out-of-bounds and unfinished input alone. */
export function PaintNumber({ label, value, min, max, step = 1, disabled, onChange }: PaintNumberProps) {
  // Unfinished text such as "1." stays while it is typed.
  const [text, setText] = useState(String(value));
  useEffect(() => setText(current => Number(current) === value ? current : String(value)), [value]);
  return <QuireField label={label} width="100%" disabled={disabled}>
    {({ controlProps }) => <QuireInputNumber {...controlProps} label={label} size="sm" width="100%" min={min} max={max} step={step} disabled={disabled} value={text}
      onValueCommit={() => setText(String(value))}
      onValueChange={(typed, { valueAsNumber: next }) => {
        setText(typed);
        if (Number.isFinite(next) && next >= min && next <= max && next !== value) onChange(next);
      }} />}
  </QuireField>;
}

/** @param props - Color and its name. @returns Name above a color picker without transparency, which has a field of its own. */
export function PaintColor({ label, value, disabled, onChange }: PaintColorProps) {
  return <div className="qk-paint__color"><span>{label}</span>
    <QuireColorPicker label={label} showAlpha={false} allowReset={false} disabled={disabled} value={value} size="sm" onCommit={color => {
      const next = readPaintColor(color);
      if (next) onChange(next);
    }} />
  </div>;
}
