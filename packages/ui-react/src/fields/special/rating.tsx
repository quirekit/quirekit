import { RatingGroup, useRatingGroup } from "@ark-ui/react/rating-group";
import { ratingCount, ratingValue } from "@quirekit/ui/shared";
import { useId, useImperativeHandle, useLayoutEffect, useRef, type CSSProperties } from "react";
import { withRef } from "../../shared/react";
import { QuireButton } from "../../button/button";
import { useQuireKitMessages } from "../../providers/context";
import { QuireIcon } from "../../providers/icon";
import { cx } from "../../shared/classes";
import { useControllable } from "../../shared/state";
import { useControl } from "../shared/control";
import type { QuireRatingProps } from "./types";

/** @param props - Score model and star options. @returns A labelled radio group and one native form value. */
export const QuireRating = /* @__PURE__ */ withRef(function QuireRating(props: QuireRatingProps) {
  const { field, input } = useControl();
  const { ref, id, label, hideLabel, size = "md", count: requested = 5, value, defaultValue = 0, allowHalf = false,
    clearable, showValue = true, name = "", form, className, color, renderValue, onValueChange,
    disabled = field?.disabled ?? false, readOnly = field?.readOnly ?? false,
    required = field?.required ?? false, invalid = field?.invalid ?? false,
    "aria-describedby": description, "aria-labelledby": labelledBy, ...rest } = props;
  const messages = useQuireKitMessages("rating");
  const root = useRef<HTMLDivElement>(null);
  const instance = "qk-rating-" + useId();
  const count = ratingCount(requested);
  const labelId = field?.ids.label ?? instance + "-label";
  const help = Array.from(new Set(cx(description, input?.["aria-describedby"], instance + "-value").split(/\s+/))).join(" ");
  const iconSize = ({ sm: 16, md: 20, lg: 24 } as const)[size];
  // Keep the native form value at zero when Ark reports its negative empty sentinel.
  const [current, change] = useControllable(value, defaultValue, onValueChange);
  const score = ratingValue(current, count, allowHalf);
  const clearing = useRef(false);
  const api = useRatingGroup({
    id: instance, ids: { label: labelId, hiddenInput: id ?? field?.ids.control ?? instance + "-input" },
    defaultValue: ratingValue(defaultValue, count, allowHalf),
    value: score,
    count, allowHalf, disabled, readOnly, required, name, form,
    onValueChange: details => change(ratingValue(details.value, count, allowHalf))
  });

  /** Keep keyboard focus on the visible choices, including native validation and clear. */
  function focus() {
    if (!disabled) root.current?.querySelector<HTMLElement>('[role="radio"][aria-checked="true"], [role="radio"][tabindex="0"]')?.focus();
  }
  useImperativeHandle(ref, () => ({ focus }));
  useLayoutEffect(() => {
    if (clearing.current && score === 0) focus();
    clearing.current = false;
  }, [score]);
  return <RatingGroup.RootProvider {...rest} ref={root} value={api} data-invalid={invalid ? "" : undefined}
    data-size={size} className={cx("qk-rating", className)}>
    {!field && <RatingGroup.Label className={cx("qk-rating__label", hideLabel && "sr-only")}>
      {label}{required && <span aria-hidden="true" className="qk-rating__required">*</span>}
    </RatingGroup.Label>}
    <div className="qk-rating__row">
      <RatingGroup.Control className="qk-rating__control" aria-labelledby={labelledBy ?? labelId}
        style={color ? { "--qk-rating-color": color } as CSSProperties : undefined}
        onPointerEnter={api.getControlProps().onPointerMove}
        onKeyDownCapture={event => api.getControlProps().onPointerLeave?.(event as unknown as React.PointerEvent<HTMLDivElement>)}
        aria-describedby={help} aria-invalid={invalid || undefined} aria-required={required || undefined}>
        {api.items.map(index => <RatingGroup.Item key={index} index={index} {...(disabled && { tabIndex: -1 })}
          aria-label={messages.item(Math.ceil(score) === index ? score : index, count)}
          aria-checked={score > 0 && Math.ceil(score) === index} className={"qk-rating__item qk-rating__item--" + size}>
          <span className="qk-rating__glyph" aria-hidden="true">
            <QuireIcon name="star" size={iconSize} />
            <span className="qk-rating__fill"><QuireIcon name="star" size={iconSize} /></span>
          </span>
        </RatingGroup.Item>)}
      </RatingGroup.Control>
      <span id={instance + "-value"} className={cx("qk-rating__value", !showValue && "sr-only")}>
        {renderValue ? renderValue({ value: score, count }) : messages.value(score, count)}
      </span>
      {clearable && !readOnly && !disabled && <QuireButton size="xs" variant="ghost" disabled={score === 0}
        onClick={() => { clearing.current = true; api.clearValue(); }}>{messages.clear}</QuireButton>}
    </div>
    <RatingGroup.HiddenInput hidden={false} tabIndex={-1} className="sr-only" aria-label={label}
      aria-invalid={invalid || undefined} pattern={required ? "(?:[1-9][0-9]*(?:[.]5)?|0[.]5)" : undefined}
      onFocus={focus} onInvalid={event => { event.preventDefault(); focus(); }} />
  </RatingGroup.RootProvider>;
});
