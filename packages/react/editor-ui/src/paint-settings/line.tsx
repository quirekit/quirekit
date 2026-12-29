import {
  defaultPaintOutline, defaultPaintShadow, describePaintOutline, describePaintShadow, paintCompounds, paintDashes, paintMessage, paintOpacity, paintOutlineKinds,
  paintShadowKinds, paintTransparency, type PaintMessage
} from "@quirekit/editor-ui/paint-settings";
import { QuireField, QuireSegmented, QuireSelect } from "@quirekit/ui-react";
import { EditorUISettingPopover } from "../overlays/setting";
import { PaintColor, PaintNumber } from "./fields";
import type { PaintOutline, PaintSettingsProps, PaintShadow } from "./types";

/** @param props - Current outline; null for none. @returns One line that opens its color, transparency, width, dash and compound style. */
export function PaintOutlineSettings({ locale, value, disabled = false, onChange }: PaintSettingsProps<PaintOutline | null>) {
  const text = (key: PaintMessage) => paintMessage(locale, key);
  return <EditorUISettingPopover label={text("outline")} {...describePaintOutline(locale, value)} disabled={disabled}><div className="qk-paint">
    <QuireSegmented equal size="sm" label={text("outline")} items={paintOutlineKinds(locale)} disabled={disabled}
      value={value === undefined ? "" : value ? "solid" : "none"} onValueChange={kind => kind && onChange(kind === "none" ? null : defaultPaintOutline)} />
    {value && <>
      <div className="qk-paint__line">
        <PaintColor label={text("color")} value={value.color} disabled={disabled} onChange={color => onChange({ ...value, color })} />
        <PaintNumber label={text("transparency")} value={paintTransparency(value.opacity)} min={0} max={100} disabled={disabled} onChange={next => onChange({ ...value, opacity: paintOpacity(next) })} />
      </div>
      <div className="qk-paint__line">
        <PaintNumber label={text("width")} value={value.width} min={0.25} max={100} step={0.25} disabled={disabled} onChange={width => onChange({ ...value, width })} />
        <QuireField label={text("dash")} width="100%" disabled={disabled}>
          {({ controlProps }) => <QuireSelect {...controlProps} label={text("dash")} size="sm" width="100%" items={paintDashes(locale, value.dash)} value={value.dash}
            onValueChange={dash => dash && onChange({ ...value, dash: dash as PaintOutline["dash"] })} />}
        </QuireField>
      </div>
      {value.compound && <QuireField label={text("compound")} width="100%" disabled={disabled}>
        {({ controlProps }) => <QuireSelect {...controlProps} label={text("compound")} size="sm" width="100%" items={paintCompounds(locale)} value={value.compound!}
          onValueChange={compound => compound && onChange({ ...value, compound: compound as NonNullable<PaintOutline["compound"]> })} />}
      </QuireField>}
    </>}
  </div></EditorUISettingPopover>;
}

/** @param props - Current shadow; null for none. @returns One line that opens its color, transparency, blur, distance and angle. */
export function PaintShadowSettings({ locale, value, disabled = false, onChange }: PaintSettingsProps<PaintShadow | null>) {
  const text = (key: PaintMessage) => paintMessage(locale, key);
  return <EditorUISettingPopover label={text("shadow")} {...describePaintShadow(locale, value)} disabled={disabled}><div className="qk-paint">
    <QuireSegmented equal size="sm" label={text("shadow")} items={paintShadowKinds(locale)} disabled={disabled}
      value={value === undefined ? "" : value ? "some" : "none"} onValueChange={kind => kind && onChange(kind === "none" ? null : defaultPaintShadow)} />
    {value && <>
      <div className="qk-paint__line">
        <PaintColor label={text("color")} value={value.color} disabled={disabled} onChange={color => onChange({ ...value, color })} />
        <PaintNumber label={text("transparency")} value={paintTransparency(value.opacity)} min={0} max={100} disabled={disabled} onChange={next => onChange({ ...value, opacity: paintOpacity(next) })} />
      </div>
      <div className="qk-paint__line">
        <PaintNumber label={text("blur")} value={value.blur} min={0} max={100} disabled={disabled} onChange={blur => onChange({ ...value, blur })} />
        <PaintNumber label={text("distance")} value={value.distance} min={0} max={200} disabled={disabled} onChange={distance => onChange({ ...value, distance })} />
        <PaintNumber label={text("angle")} value={value.direction} min={0} max={359} disabled={disabled} onChange={direction => onChange({ ...value, direction })} />
      </div>
    </>}
  </div></EditorUISettingPopover>;
}
