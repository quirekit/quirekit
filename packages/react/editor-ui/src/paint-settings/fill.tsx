import type { DrawingGradient, DrawingPatternFill } from "@quirekit/drawing-geometry";
import {
  changePaintFillKind, changePaintGradientType, changePaintStart, describePaintFill, paintMessage, paintOpacity, paintTransparency, projectPaintFill,
  type PaintFillKind, type PaintGradientType, type PaintMessage
} from "@quirekit/editor-ui/paint-settings";
import { QuireCheckbox, QuireField, QuirePresetGallery, QuireSegmented, QuireSelect } from "@quirekit/ui-react";
import { EditorUISettingPopover } from "../overlays/setting";
import { PaintColor, PaintNumber } from "./fields";
import { PaintStops } from "./stops";
import type { PaintFillSettingsProps } from "./types";

/** @param items - Choices. @param value - One of them. @returns Its picture. */
function picture(items: readonly { readonly value: string; readonly image: string }[], value: string) {
  return { backgroundImage: items.find(item => item.value === value)?.image };
}

/** @param props - Current fill and what may be chosen. @returns One line that opens the settings for no fill, one color, a gradient or a pattern. */
export function PaintFillSettings({ locale, value, options, disabled = false, onChange }: PaintFillSettingsProps) {
  const view = projectPaintFill(locale, value, options), text = (key: PaintMessage) => paintMessage(locale, key);
  const setGradient = (gradient: DrawingGradient) => onChange({ kind: "gradient", gradient });
  const gradient = value?.kind === "gradient" ? value.gradient : undefined, choices = view.gradient;
  const pattern = value?.kind === "pattern" ? value.pattern : undefined;
  const setPattern = (change: Partial<DrawingPatternFill>) => pattern && onChange({ kind: "pattern", pattern: { ...pattern, ...change } });
  return <EditorUISettingPopover label={text("fill")} {...describePaintFill(locale, value)} disabled={disabled}><div className="qk-paint">
    <QuireSegmented equal size="sm" label={text("fill")} items={view.kinds} value={view.kind} disabled={disabled}
      onValueChange={kind => kind && onChange(changePaintFillKind(value, kind as PaintFillKind, options.theme))} />
    {value?.kind === "solid" && <div className="qk-paint__line">
      <PaintColor label={text("color")} value={value.color} disabled={disabled} onChange={color => onChange({ ...value, color })} />
      <PaintNumber label={text("transparency")} value={paintTransparency(value.opacity)} min={0} max={100} disabled={disabled}
        onChange={next => onChange({ ...value, opacity: paintOpacity(next) })} />
    </div>}
    {gradient && choices && <>
      <QuirePresetGallery label={text("presets")} hideLabel presentation="icons" items={choices.presets} value={choices.preset} disabled={disabled}
        maxColumns={options.theme.length} minItemWidth="28px"
        onSelect={preset => setGradient({ ...gradient, stops: choices.presets.find(item => item.value === preset)!.result })}
        renderPreview={({ item }) => <span className="qk-paint__swatch" style={picture(choices.presets, item.value)} />} />
      <PaintStops locale={locale} gradient={gradient} disabled={disabled} onChange={stops => setGradient({ ...gradient, stops })} />
      <div className="qk-paint__line">
        <QuireField label={text("type")} width="100%" disabled={disabled}>
          {({ controlProps }) => <QuireSelect {...controlProps} label={text("type")} size="sm" width="100%" items={choices.types} value={gradient.type}
            onValueChange={type => type && setGradient(changePaintGradientType(gradient, type as PaintGradientType))} />}
        </QuireField>
        {gradient.type === "linear" && <PaintNumber label={text("angle")} value={gradient.angle} min={0} max={359} disabled={disabled}
          onChange={angle => setGradient({ ...gradient, angle })} />}
        {choices.starts.length > 0 && <QuireField label={text("start")} width="100%" disabled={disabled}>
          {({ controlProps }) => <QuireSelect {...controlProps} label={text("start")} size="sm" width="100%" items={choices.starts} value={choices.start ?? null}
            onValueChange={start => start && setGradient(changePaintStart(gradient, start))} />}
        </QuireField>}
      </div>
      {options.rotates && <QuireCheckbox label={text("rotate")} disabled={disabled} checked={gradient.rotateWithShape}
        onCheckedChange={next => setGradient({ ...gradient, rotateWithShape: next === true })} />}
    </>}
    {pattern && <>
      <QuireSelect label={text("pattern")} size="sm" width="100%" items={view.patterns} value={pattern.preset} disabled={disabled}
        onValueChange={preset => preset && setPattern({ preset })}
        leading={<span className="qk-paint__tile" style={picture(view.patterns, pattern.preset)} />}
        renderItem={item => <span className="qk-paint__choice"><span className="qk-paint__tile" style={picture(view.patterns, item.value)} />{item.label}</span>} />
      <div className="qk-paint__line">
        <PaintColor label={text("foreground")} value={pattern.foreground} disabled={disabled} onChange={foreground => setPattern({ foreground })} />
        <PaintColor label={text("background")} value={pattern.background} disabled={disabled} onChange={background => setPattern({ background })} />
      </div>
    </>}
  </div></EditorUISettingPopover>;
}
