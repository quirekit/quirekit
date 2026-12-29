import { defaultControlSize } from "@quirekit/ui/shared";
import { ToggleGroup } from "@ark-ui/react/toggle-group";
import { useRef } from "react";
import { QuireButton } from "../../button/button";
import { cx } from "../../shared/classes";
import { useChoices } from "./model";
import type { QuireToggleGroupProps } from "./types";

/** @param props - Selection policy, item layout and form binding. @returns A keyboard-navigable group of toggles. */
export function QuireToggleGroup(props: QuireToggleGroupProps) {
  const { items, label, size = defaultControlSize, variant = "ghost", color = "primary", orientation = "horizontal", columns,
    multiple = false, deselectable = true, rovingFocus = true, loopFocus = true, className, name, form, renderItem } = props;
  const root = useRef<HTMLDivElement>(null);
  const { value, update, readOnly, disabled, invalid } = useChoices(props, root);
  if (!multiple && value.length > 1) throw new Error("QuireToggleGroup single mode accepts at most one value.");
  return <div ref={root} className="qk-toggle-group-field">
    <ToggleGroup.Root value={value} onValueChange={details => update(details.value)}
      multiple={multiple} deselectable={deselectable} disabled={disabled} orientation={orientation} rovingFocus={rovingFocus}
      loopFocus={loopFocus} aria-label={label} aria-invalid={invalid || undefined} data-readonly={readOnly ? "" : undefined}
      data-columns={columns || undefined} style={columns ? { gridTemplateColumns: "repeat(" + Math.max(1, Math.floor(columns)) + ", minmax(0, 1fr))" } : undefined}
      className={cx("qk-toggle-group", "qk-toggle-group--" + orientation, className)}>
      {items.map(item => {
        const selected = value.includes(item.value);
        const outlined = variant === "outline" && selected;
        return <ToggleGroup.Item key={item.value} value={item.value} disabled={item.disabled} asChild>
          <QuireButton size={size} color={outlined ? color : "neutral"} disabled={disabled || !!item.disabled}
            variant={variant === "outline" ? "outline" : selected ? "soft" : "ghost"}
            className={outlined ? "qk-toggle-group__item--selected-" + color : undefined}
            aria-label={item.label} aria-disabled={readOnly || undefined}>
            <span className="qk-toggle-group__content">{renderItem ? renderItem(item, selected) : item.label}</span>
          </QuireButton>
        </ToggleGroup.Item>;
      })}
    </ToggleGroup.Root>
    {name && items.filter(item => !item.disabled && value.includes(item.value)).map(item =>
      <input key={item.value} type="hidden" name={name} form={form} value={item.value} disabled={disabled} />)}
  </div>;
}
