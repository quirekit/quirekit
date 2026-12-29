import { ColorPicker, useColorPickerContext } from "@ark-ui/react/color-picker";
import { projectColorChannels, editColorChannel, type QuireKitColorInputFormat } from "@quirekit/ui/shared";
import { useEffect, useState } from "react";
import { QuireButton, QuireIconButton } from "../button/button";
import { QuireInputNumber } from "../fields/number/number";
import { useQuireKitMessages } from "../providers/context";
import { QuireIcon } from "../providers/icon";
import { QuireSelect } from "../select/select";
import { cx } from "../shared/classes";
import type { QuireColorEditorProps } from "./types";

/** @param props - Return to presets. @returns An explicit destination for the untitled precision editor. */
export function PaletteBack({ onClick, disabled = false }: { onClick: QuireColorEditorProps["onBack"]; disabled?: boolean }) {
  const text = useQuireKitMessages("colorPicker");
  return <QuireButton className="qk-color-picker__back" variant="text" color="neutral" disabled={disabled} onClick={onClick}
    leading={<QuireIcon name="chevronLeft" />}>{text.back}</QuireButton>;
}

/** @param props - Allowed color spaces and optional tools. @returns Channel editor for the nearest color root. */
export function QuireColorEditor({ className, label, showAlpha = true, showEyedropper = true, showBack, onBack, headerActions,
  inputFormats = ["hex", "rgb", "hsl", "hsb"], defaultInputFormat = "hex", formatContentAttributes }: QuireColorEditorProps) {
  const api = useColorPickerContext();
  const text = useQuireKitMessages("colorPicker");
  const [format, setFormat] = useState<QuireKitColorInputFormat>(defaultInputFormat);
  const [canPick, support] = useState(false);
  useEffect(() => { support("EyeDropper" in window); }, []);
  const state = api.getChannelInputProps({ channel: "hex" });
  const locked = { disabled: !!state.disabled, readOnly: !!state.readOnly };
  return <section className={cx("qk-color-picker__editor", className)} aria-label={label ?? text.editor}>
    {(showBack || headerActions != null) && <div className="qk-color-picker__editor-header">
      {showBack && <PaletteBack onClick={onBack} />}
      {headerActions}
    </div>}
    <ColorPicker.Area xChannel="saturation" yChannel="brightness" className="qk-color-picker__area" aria-label={text.area}>
      <ColorPicker.AreaBackground className="qk-color-picker__area-background" />
      <ColorPicker.AreaThumb className="qk-color-picker__area-thumb" />
    </ColorPicker.Area>
    <div className="qk-color-picker__slider-row">
      {showEyedropper && <ColorPicker.EyeDropperTrigger asChild>
        <QuireIconButton className="qk-color-picker__eye-dropper" variant="outline" color="neutral"
          disabled={!canPick || locked.disabled || locked.readOnly} label={text.eyedropper}
          title={canPick ? text.eyedropper : text.eyedropperUnsupported(text.eyedropper)}>
          <QuireIcon name="pipette" />
        </QuireIconButton>
      </ColorPicker.EyeDropperTrigger>}
      <div className="qk-color-picker__sliders">
        {(["hue", "alpha"] as const).map(channel => (channel === "hue" || showAlpha) &&
          <ColorPicker.ChannelSlider key={channel} channel={channel} className="qk-color-picker__slider" aria-label={text[channel]}>
            {channel === "alpha" && <ColorPicker.TransparencyGrid className="qk-color-picker__transparency-grid" />}
            <ColorPicker.ChannelSliderTrack className="qk-color-picker__slider-track" />
            <ColorPicker.ChannelSliderThumb className="qk-color-picker__slider-thumb" />
          </ColorPicker.ChannelSlider>)}
      </div>
    </div>
    <div className={cx("qk-color-picker__inputs", !showAlpha && "qk-color-picker__inputs--without-alpha")}>
      <div className="qk-color-picker__input-group">
        <span>{text.format}</span>
        <QuireSelect value={format} items={inputFormats.map(value => ({ value, label: value.toUpperCase() }))}
          label={text.formatLabel} size="md" width="100%" contentWidth="88px" contentProps={{ ...formatContentAttributes }}
          onValueChange={v => { if (v) setFormat(v as QuireKitColorInputFormat); }} />
      </div>
      <div className="qk-color-picker__input-group">
        {format === "hex" ? <><span>{text.value}</span>
          <ColorPicker.ChannelInput channel="hex" aria-label={text.hexValue} className="qk-color-picker__input" onInput={e => {
            const v = e.currentTarget.value.trim();
            if (!(e.nativeEvent as InputEvent).isComposing && !locked.disabled && !locked.readOnly && /^#?(?:[\da-f]{6}|[\da-f]{8})$/i.test(v))
              api.setValue(v.startsWith("#") ? v : "#" + v);
          }} /></> : <div className="qk-color-picker__channel-inputs">
            {projectColorChannels(format, api.value).map(item => <label key={item.channel} className="qk-color-picker__input-group">
              <span>{item.label}</span>
              <QuireInputNumber {...locked} value={String(item.value)} label={format.toUpperCase() + " " + item.label}
                min={item.min} max={item.max} step={1} size="md" width="100%" data-channel={item.channel}
                onValueChange={v => { const next = editColorChannel(format, api.value, item.channel, v); if (next) api.setValue(next); }} />
            </label>)}
          </div>}
      </div>
      {showAlpha && <label className="qk-color-picker__input-group qk-color-picker__input-group--alpha">
        <span>Alpha</span>
        <QuireInputNumber {...locked} value={String(Math.round(api.alpha * 100) / 100)} label={text.alpha} min={0} max={1}
          step={0.01} size="md" width="100%" onValueChange={v => {
            const alpha = parseFloat(v);
            if (Number.isFinite(alpha)) api.setChannelValue("alpha", Math.max(0, Math.min(1, alpha)));
          }} />
      </label>}
    </div>
  </section>;
}
