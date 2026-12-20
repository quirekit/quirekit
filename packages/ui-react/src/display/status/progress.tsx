import { Progress } from "@ark-ui/react/progress";
import type { CSSProperties } from "react";
import { normalizeProgressRange, normalizeProgressValue, progressCircleStyle, widestProgressText } from "@quirekit/ui/shared";
import { withRef } from "../../shared/react";
import { useQuireKitLocale, useQuireKitMessages } from "../../providers/context";
import { cx } from "../../shared/classes";
import { useControllable } from "../../shared/state";
import type { QuireProgressProps } from "./types";

/** @param props - Task value, range and presentation. @returns A named linear, circular or indeterminate progress display. */
export const QuireProgress = /* @__PURE__ */ withRef(function QuireProgress({ label, value, shape = "linear", defaultValue = shape === "spinner" ? null : 0,
  min = 0, max = 100, formatOptions = { style: "percent" }, size = "md", circleSize, circleThickness, tone = "primary",
  showLabel = shape !== "spinner", showValue = shape !== "spinner", renderLabel, renderValue,
  onValueChange, className, id, ...rest }: QuireProgressProps) {
  const text = useQuireKitMessages("progress");
  const locale = useQuireKitLocale();
  // Preserve the original measurement so that widening a clipped range can reveal it again.
  const [raw, setRaw] = useControllable(value, defaultValue, onValueChange);
  const range = normalizeProgressRange(min, max);
  const bounded = normalizeProgressValue(raw, range.min, range.max);
  return <Progress.Root {...rest} {...(id !== undefined && { id })} {...range} value={bounded} locale={locale} formatOptions={formatOptions}
    className={cx("qk-progress", "qk-progress--" + shape, "qk-progress--" + size, "qk-progress--" + tone, className)}
    onValueChange={details => setRaw(details.value)}>
    <Progress.Context>{progress => {
      const { indeterminate, value } = progress;
      const valueText = indeterminate ? text.indeterminate : progress.valueAsString;
      const context = { value, percent: indeterminate ? 0 : progress.percent, valueText, indeterminate };
      const accessible = { "aria-labelledby": progress.getLabelProps().id, "aria-valuetext": valueText };
      const caption = <Progress.Label className={cx(shape === "circle" ? "qk-progress__circle-label" : "qk-progress__label",
        !showLabel && "qk-progress__label--hidden")}>
        {renderLabel ? renderLabel(context) : label}
      </Progress.Label>;
      const measurement = showValue && <Progress.ValueText
        className={shape === "circle" ? "qk-progress__circle-value" : "qk-progress__value qk-steady-value"}
        data-widest={shape === "circle" ? undefined : widestProgressText(locale, formatOptions)}
        title={shape === "circle" ? valueText : undefined}>
        {renderValue ? renderValue(context) : valueText}
      </Progress.ValueText>;
      if (shape === "linear") return <>
        <div className={cx("qk-progress__header", !showLabel && !showValue && "qk-progress__label--hidden")}>
          {caption}{measurement}
        </div>
        <Progress.Track {...accessible} className="qk-progress__track">
          <Progress.Range className="qk-progress__range" />
        </Progress.Track>
      </>;
      return <>
        <div className="qk-progress__circle-wrap">
          <Progress.Circle {...accessible} className="qk-progress__circle" style={progressCircleStyle(circleSize, circleThickness) as CSSProperties}>
            <Progress.CircleTrack className="qk-progress__circle-track" />
            <Progress.CircleRange opacity={!indeterminate && progress.percent === 0 ? 0 : 1} className="qk-progress__circle-range" />
          </Progress.Circle>
          {shape === "circle" && measurement}
        </div>
        {caption}
        {shape === "spinner" && measurement}
      </>;
    }}</Progress.Context>
  </Progress.Root>;
});
