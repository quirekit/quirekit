import { Checkbox } from "@ark-ui/react/checkbox";
import { Field, useFieldContext } from "@ark-ui/react/field";
import { defaultControlSize, checkboxAllState, checkboxToggleAll, type QuireKitCheckboxGroupContext } from "@quirekit/ui/shared";
import { useId, useRef, type ReactNode } from "react";
import { cx } from "../../shared/classes";
import { useChoices } from "./model";
import { QuireCheckbox } from "./checkbox";
import type { QuireCheckboxGroupProps } from "./types";

/** @param props - Identity scoped to this group's field. @returns A distinct association for each native control. */
export function ChoiceFieldItem({ value, children }: { value: string; children: ReactNode }) {
  return useFieldContext() ? <Field.Item value={value}>{children}</Field.Item> : children;
}

/** @param props - Options and bulk actions. @returns A fieldset whose enabled inputs submit separate native values. */
export function QuireCheckboxGroup(props: QuireCheckboxGroupProps) {
  const { items, size = defaultControlSize, orientation = "vertical", hideLabel, label, name, form, before, after, renderItem, className } = props;
  const root = useRef<HTMLFieldSetElement>(null);
  const id = useId();
  const { value, update, readOnly, disabled, invalid } = useChoices(props, root);
  const input = useFieldContext()?.getInputProps();
  const context: QuireKitCheckboxGroupContext = {
    value, size, readOnly, allChecked: checkboxAllState(items, value), allDisabled: disabled || items.every(item => item.disabled),
    toggleAll: () => update(checkboxToggleAll(items, value))
  };
  return <fieldset ref={root} form={form} disabled={disabled} aria-invalid={invalid || undefined}
    aria-describedby={input?.["aria-describedby"]} aria-errormessage={input?.["aria-errormessage"]}
    className={cx("qk-checkbox-group", className)}>
    <legend id={id} className={hideLabel ? "sr-only" : "qk-checkbox-group__label"}>{label}</legend>
    <div className="qk-checkbox-group__content">
      <ChoiceFieldItem value={id + ":before"}>{typeof before === "function" ? before(context) : before}</ChoiceFieldItem>
      <Checkbox.Group value={value} onValueChange={update} disabled={disabled} readOnly={readOnly} invalid={invalid}
        aria-labelledby={id} className={"qk-checkbox-group__items qk-checkbox-group__items--" + orientation}>
        {items.map(item => <ChoiceFieldItem key={item.value} value={id + ":item:" + item.value}>
          <QuireCheckbox {...item} checked={value.includes(item.value)} size={size} readOnly={readOnly} required={false}
            disabled={disabled || !!item.disabled} invalid={invalid} {...(name && { name })} {...(form && { form })}>
            {renderItem?.(item, value.includes(item.value))}
          </QuireCheckbox>
        </ChoiceFieldItem>)}
      </Checkbox.Group>
      <ChoiceFieldItem value={id + ":after"}>{typeof after === "function" ? after(context) : after}</ChoiceFieldItem>
    </div>
  </fieldset>;
}
