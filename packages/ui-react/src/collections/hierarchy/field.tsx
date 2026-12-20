import { hierarchyPanelGap } from "@quirekit/ui/shared";
import { useId, useRef, type ReactNode, type RefObject } from "react";
import { FieldAction } from "../../fields/shared/action";
import { useControl, useNativeReset } from "../../fields/shared/control";
import { QuireInput } from "../../fields/text/input";
import { QuirePopoverContent, QuirePopoverRoot, QuirePopoverTitle, QuirePopoverTrigger } from "../../popover/popover";
import { useQuireKitMessages } from "../../providers/context";
import { QuireIcon } from "../../providers/icon";
import { cx } from "../../shared/classes";
import type { useHierarchy } from "./state";

/** @param props - Hierarchy model, value separator, column sizing and browsing surface. @returns A search popup with a native required constraint. */
export function PickerField({ state, separator, columns, root, children }: {
  state: ReturnType<typeof useHierarchy>; separator?: string; columns?: boolean; root?: RefObject<HTMLDivElement | null>; children: ReactNode;
}) {
  const { settings, open, setOpen, disabled, required, readOnly, invalid, entries, value, query, search, commit, reset } = state;
  const { label, width = "280px", searchable = true, portalled = true, clearable = true, name, form, className } = settings;
  const { field, input } = useControl();
  const id = useId();
  const text = useQuireKitMessages("hierarchyPicker");
  const tree = useQuireKitMessages("treeSelect");
  const trigger = useRef<HTMLButtonElement>(null);
  const validation = useRef<HTMLSelectElement>(null);
  const display = value.map(key => entries.find(entry => entry.node.id === key)?.node.label ?? key).join(separator ?? tree.separator);
  const visible = display || settings.placeholder || text.placeholder;
  useNativeReset(validation, form, () => {
    reset();
    if (validation.current) validation.current.value = (settings.value ?? settings.defaultValue)?.length ? "selected" : "";
  });
  return <div ref={root} className={cx("qk-hierarchy-picker", className)} style={{ width }} data-invalid={invalid || undefined}>
    <QuirePopoverRoot open={open} onOpenChange={setOpen} portalled={portalled} gutter={hierarchyPanelGap}
      {...(columns && { positioning: { flip: ["top-start"] } })}>
      <div className="qk-hierarchy-picker__control" data-clearable={clearable && !disabled && !readOnly ? "" : undefined}>
        <QuirePopoverTrigger asChild>
          <button type="button" ref={trigger} {...(field && { id: field.ids.control })} disabled={disabled}
            className="qk-select__trigger qk-select__trigger--sm qk-hierarchy-picker__trigger"
            aria-disabled={readOnly || undefined} aria-invalid={invalid || undefined} aria-required={required || undefined}
            aria-describedby={input?.["aria-describedby"]} aria-errormessage={input?.["aria-errormessage"]}
            aria-label={text.trigger(label, visible)} title={display} onClickCapture={event => { if (readOnly) event.preventDefault(); }}>
            <span className={cx("qk-hierarchy-picker__value", !display && "text-qk-text-tertiary")}>{visible}</span>
            <span className="qk-select__indicator" aria-hidden="true"><QuireIcon name="chevronDown" size={16} /></span>
          </button>
        </QuirePopoverTrigger>
        {clearable && !!value.length && !disabled && !readOnly && <FieldAction label={text.clear(label)}
          className="qk-hierarchy-picker__clear" onClick={() => { commit([]); trigger.current?.focus(); }} />}
      </div>
      <QuirePopoverContent portalled={portalled} showArrow={false} border="subtle"
        className={cx("qk-hierarchy-picker__popup", columns && "qk-hierarchy-picker__popup--columns")}>
        <QuirePopoverTitle className="sr-only">{label}</QuirePopoverTitle>
        {searchable && <div className="qk-hierarchy-picker__search">
          <QuireInput id={id + "-query"} value={query} onValueChange={search} aria-label={text.search(label)}
            placeholder={settings.searchPlaceholder ?? text.searchPlaceholder} width="100%" clearable required={false} invalid={false} />
        </div>}
        {children}
      </QuirePopoverContent>
    </QuirePopoverRoot>
    <select ref={validation} className="sr-only" tabIndex={-1} aria-hidden="true" form={form} disabled={disabled}
      required={required && !readOnly} value={value.length ? "selected" : ""} onFocus={() => trigger.current?.focus()}
      onChange={event => { event.currentTarget.value = value.length ? "selected" : ""; }}>
      <option value="" /><option value="selected">{display}</option>
    </select>
    {value.map((key, index) => <input key={index + ":" + key} type="hidden" name={name} form={form} value={key} disabled={disabled} />)}
  </div>;
}
