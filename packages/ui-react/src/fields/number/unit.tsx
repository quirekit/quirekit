import { defaultControlSize } from "@quirekit/ui/shared";
import { Field } from "@ark-ui/react/field";
import { withRef } from "../../shared/react";
import { QuireSpace } from "../../layout/layout";
import { useQuireKitLocale } from "../../providers/context";
import { QuireSelect } from "../../select/select";
import { cx } from "../../shared/classes";
import { useControl } from "../shared/control";
import { QuireInputNumber } from "./number";
import type { QuireInputNumberUnitProps } from "./types";

/** @param value - Numeric model or empty state. @returns Ark's text representation. */
function text(value: number | null) {
  return value !== null && Number.isFinite(value) ? String(value) : "";
}

/** @param props - Numeric and unit choices. @returns Two separately labelled and independently editable controls. */
export const QuireInputNumberUnit = /* @__PURE__ */ withRef(function QuireInputNumberUnit(props: QuireInputNumberUnitProps) {
  const locale = useQuireKitLocale();
  const { field } = useControl();
  const { value, defaultValue = null, onValueChange, unit, defaultUnit, unitLabel, units, unitName, onUnitChange, size = defaultControlSize,
    width = "100%", unitWidth = "6em", precision = 2, disabled = field?.disabled ?? false, readOnly = field?.readOnly ?? false,
    className, style, ...number } = props;
  return <QuireSpace className={cx("qk-input-number-unit", className)} block wrap={false} gap="inlineTight"
    role="group" aria-label={number.label} style={{ width, ...style }}>
    <QuireInputNumber {...number} width="100%" className="qk-layout-grow" defaultValue={text(defaultValue)}
      {...(value !== undefined && { value: text(value) })} size={size} disabled={disabled} readOnly={readOnly}
      formatOptions={{ maximumFractionDigits: precision }}
      onValueChange={(_, details) => onValueChange?.(Number.isFinite(details.valueAsNumber) ? details.valueAsNumber : null)} />
    <Field.Root asChild disabled={disabled}>
      <QuireSelect width={unitWidth} className="qk-layout-fixed" size={size} label={unitLabel} items={units}
        {...(unit !== undefined && { value: unit })} {...(defaultUnit !== undefined && { defaultValue: defaultUnit })}
        {...(unitName && { name: unitName })} {...(number.form && { form: number.form })}
        disabled={disabled} readOnly={readOnly} contentProps={{ lang: locale }}
        onValueChange={next => { if (next !== undefined) onUnitChange?.(next); }} />
    </Field.Root>
  </QuireSpace>;
});
