import { createListCollection } from "@ark-ui/react/combobox";
import { comboboxCandidates, comboboxCollectionOptions, groupComboboxItems } from "@quirekit/ui/shared";
import { useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useControl, useNativeReset } from "../../fields/shared/control";
import { useQuireKitMessages } from "../../providers/context";
import { useControllable } from "../../shared/state";
import type { QuireComboboxProps } from "./types";

/** @param props - Available items, draft and selected value. @returns Synchronized collection and native form state. */
export function useComboboxModel(props: QuireComboboxProps) {
  const { field } = useControl();
  const { items, value, defaultValue, inputValue, defaultInputValue, onValueChange, onInputValueChange,
    allowCustomValue, filter = "contains", disabled = field?.disabled ?? false, readOnly = field?.readOnly ?? false,
    invalid = field?.invalid ?? false, required = field?.required ?? false } = props;
  const text = useQuireKitMessages("combobox");
  const input = useRef<HTMLInputElement>(null);
  const [initial] = useState(() => ({ defaultValue, defaultInputValue }));
  const [local, setLocal] = useState<string | undefined>(initial.defaultValue);
  const selected = value === undefined ? local : value ?? undefined;
  const label = items.find(item => item.value === selected)?.label ?? selected ?? "";
  const [draft, setDraft] = useState(initial.defaultInputValue ?? label);
  const display = inputValue ?? draft;
  const [open, show] = useControllable(props.open, props.defaultOpen ?? false, props.onOpenChange);
  const previous = useRef({ selected, label, open });
  useImperativeHandle(props.ref, () => input.current!, []);

  useLayoutEffect(() => {
    const old = previous.current;
    previous.current = { selected, label, open };
    if (inputValue !== undefined) return;
    // A late label may replace a placeholder identifier, but must not erase a search in progress.
    if ((value !== undefined && (selected !== old.selected || (old.open && !open))) ||
      (old.label !== label && (draft === "" || draft === old.label))) setDraft(label);
  }, [selected, value, label, inputValue, open, draft]);
  useLayoutEffect(() => {
    input.current?.setCustomValidity(required && !disabled && !readOnly && !selected ? text.required : "");
  }, [required, disabled, readOnly, selected, text]);
  useNativeReset(input, props.form, () => {
    const next = value === undefined ? initial.defaultValue : value;
    const nextDraft = inputValue ?? initial.defaultInputValue ?? items.find(item => item.value === next)?.label ?? next ?? "";
    if (value === undefined) { setLocal(next ?? undefined); onValueChange?.(next ?? undefined); }
    if (inputValue === undefined) { setDraft(nextDraft); onInputValueChange?.(nextDraft); }
    if (open) show(false);
    if (input.current) input.current.value = nextDraft;
  });

  const groups = useMemo(() => groupComboboxItems(comboboxCandidates(items, selected, display, filter, allowCustomValue)),
    [items, selected, display, filter, allowCustomValue]);
  const collection = useMemo(() => createListCollection(comboboxCollectionOptions(groups)), [groups]);
  return {
    input, collection, groups, selected, display, open, show, disabled, readOnly, invalid, required,
    change: (next: string | undefined) => {
      if (disabled || readOnly) return;
      if (value === undefined) setLocal(next);
      onValueChange?.(next);
    },
    type: (next: string) => {
      if (disabled || readOnly) return;
      if (inputValue === undefined) setDraft(next);
      onInputValueChange?.(next);
    }
  };
}
