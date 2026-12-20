import { RadioGroup } from "@ark-ui/react/radio-group";
import { SegmentGroup } from "@ark-ui/react/segment-group";
import { defaultControlSize, guardRadioReadOnlyKey } from "@quirekit/ui/shared";
import { useId, type KeyboardEvent } from "react";
import { cx } from "../../shared/classes";
import { useControl } from "../shared/control";
import type { QuireRadioGroupProps, QuireSegmentedProps } from "./types";

/** @param props - One radio model. @returns Shared native group state and readonly keyboard policy. */
function useRadios(props: QuireRadioGroupProps | QuireSegmentedProps) {
  const { field } = useControl();
  const readOnly = props.readOnly ?? field?.readOnly ?? false;
  return {
    readOnly, disabled: props.disabled ?? field?.disabled ?? false,
    required: props.required ?? field?.required ?? false, invalid: props.invalid ?? field?.invalid ?? false,
    form: props.form, name: props.name, value: props.value, defaultValue: props.defaultValue ?? null,
    onValueChange: ({ value }: { value: string | null }) => props.onValueChange?.(value),
    onKeyDownCapture: (event: KeyboardEvent) => guardRadioReadOnlyKey(event.nativeEvent, readOnly)
  };
}

/** @param props - Radio choices and optional visible descriptions. @returns Native radios with configurable labels. */
export function QuireRadioGroup(props: QuireRadioGroupProps) {
  const { orientation = "vertical", size = defaultControlSize, items, renderItem, hideLabel, label, className } = props;
  const group = useRadios(props);
  const id = useId();
  return <RadioGroup.Root {...group} orientation={orientation}
    className={cx("qk-radio-group", "qk-radio-group--" + orientation, "qk-radio-group--" + size,
      group.invalid && "qk-radio-group--invalid", group.disabled && "qk-radio-group--disabled", className)}>
    <RadioGroup.Label className={cx("qk-radio-group__label", hideLabel && "sr-only")}>
      {label}{group.required && <span aria-hidden="true" className="qk-radio-group__required">*</span>}
    </RadioGroup.Label>
    <span className={"qk-radio-group__items qk-radio-group__items--" + orientation}>
      {items.map((item, index) => {
        const description = item.description == null ? undefined : id + "-description-" + index;
        return <RadioGroup.Item key={item.value} value={item.value} disabled={item.disabled}
          className={"qk-radio-group__item qk-radio-group__item--" + size}>
          <RadioGroup.ItemContext>{state => <>
            <RadioGroup.ItemHiddenInput disabled={state.disabled} aria-describedby={description} />
            <RadioGroup.ItemControl className={"qk-radio-group__control qk-radio-group__control--" + size}>
              <span aria-hidden="true" className={cx("qk-radio-group__mark", state.checked && "qk-radio-group__mark--selected")} />
            </RadioGroup.ItemControl>
            <span className="qk-radio-group__content">
              <RadioGroup.ItemText className="qk-radio-group__item-label">
                {renderItem ? renderItem(item, state.checked) : item.label}
              </RadioGroup.ItemText>
              {description && <span id={description} className="qk-radio-group__description">{item.description}</span>}
            </span>
          </>}</RadioGroup.ItemContext>
        </RadioGroup.Item>;
      })}
    </span>
  </RadioGroup.Root>;
}

/** @param props - Radio options and track presentation. @returns Segments whose indicator follows the selected option. */
export function QuireSegmented(props: QuireSegmentedProps) {
  const { orientation = "horizontal", shape = "rounded", size = defaultControlSize, items, renderItem, equal, label, className } = props;
  const group = useRadios(props);
  return <SegmentGroup.Root {...group} key={items.map(item => item.value).join("\u0000")} orientation={orientation}
    aria-label={label} data-qk-scope="segmented"
    className={cx("qk-segmented", "qk-segmented--" + size, "qk-segmented--" + orientation,
      shape !== "rounded" && "qk-segmented--" + shape, equal && "qk-segmented--equal", className)}>
    <SegmentGroup.Indicator className="qk-segmented__indicator" />
    {items.map(item => <SegmentGroup.Item key={item.value} value={item.value} disabled={item.disabled}
      className={"qk-segmented__item qk-segmented__item--" + size}>
      <SegmentGroup.ItemContext>{state => <>
        <SegmentGroup.ItemHiddenInput disabled={state.disabled} />
        <SegmentGroup.ItemText className="qk-segmented__label" aria-label={item.label}>
          {renderItem ? renderItem(item, state.checked) : item.label}
        </SegmentGroup.ItemText>
      </>}</SegmentGroup.ItemContext>
    </SegmentGroup.Item>)}
  </SegmentGroup.Root>;
}
