import { Slider } from "@ark-ui/react/slider";
import { widestSliderText } from "@quirekit/ui/shared";
import { cx } from "../../shared/classes";
import { useControl } from "../shared/control";
import type { QuireSliderProps } from "./types";

/** @param props - Axis, bounds and thumb identities. @returns A single- or multi-thumb slider. */
export function QuireSlider(props: QuireSliderProps) {
  const { field } = useControl();
  const { label, thumbLabels, defaultValue = [0], value, min = 0, max = 100, step = 1, origin = "start",
    orientation = "horizontal", showValue = true, unit = "", hideLabel, className, onValueChange, onValueChangeEnd,
    disabled = field?.disabled ?? false, readOnly = field?.readOnly ?? false, invalid = field?.invalid ?? false, ...rest } = props;
  return <Slider.Root {...rest} min={min} max={max} step={step} origin={origin} orientation={orientation}
    defaultValue={[...defaultValue]} value={value && [...value]} thumbSize={{ width: 16, height: 16 }}
    disabled={disabled} readOnly={readOnly} invalid={invalid} className={cx("qk-slider", "qk-slider--" + orientation, className)}
    onValueChange={details => onValueChange?.(details.value)} onValueChangeEnd={details => onValueChangeEnd?.(details.value)}>
    <Slider.Context>{api => <>
      {(!hideLabel || showValue) && <div className="qk-slider__header">
        <span className={cx("qk-slider__label", hideLabel && "sr-only")}>{label}</span>
        {showValue && <Slider.ValueText className="qk-slider__value qk-steady-value"
          data-widest={widestSliderText({ min, max, step, count: api.value.length, unit })}>{api.value.join(" – ")}{unit}</Slider.ValueText>}
      </div>}
      <Slider.Control data-readonly={readOnly ? "" : undefined} className="qk-slider__control">
        <Slider.Track className="qk-slider__track"><Slider.Range className="qk-slider__range" /></Slider.Track>
        {api.value.map((_, index) => <Slider.Thumb key={index} index={index} className="qk-slider__thumb"
          aria-label={thumbLabels?.[index] ?? (api.value.length === 1 ? label : label + " " + (index + 1))}
          aria-readonly={readOnly || undefined} data-readonly={readOnly ? "" : undefined}>
          <Slider.HiddenInput disabled={disabled} />
        </Slider.Thumb>)}
      </Slider.Control>
    </>}</Slider.Context>
  </Slider.Root>;
}
