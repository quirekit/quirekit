import { useFieldsetContext } from "@ark-ui/react/fieldset";
import { assertChoiceValues } from "@quirekit/ui/shared";
import { useMemo, useState, type RefObject } from "react";
import { useControllable } from "../../shared/state";
import { useControl, useNativeReset } from "../shared/control";
import type { ChoiceStateOptions } from "./types";

/**
 * @param props - Collection and user-owned or default selection.
 * @param root - Wrapper participating in native form reset.
 * @returns Guarded updates plus effective field and selection state.
 */
export function useChoices(props: ChoiceStateOptions, root: RefObject<HTMLElement | null>) {
  const { field } = useControl();
  const fieldset = useFieldsetContext();
  const disabled = props.disabled ?? field?.disabled ?? fieldset?.disabled ?? false;
  const readOnly = props.readOnly ?? field?.readOnly ?? false;
  const invalid = props.invalid ?? field?.invalid ?? fieldset?.invalid ?? false;
  const [initial] = useState(() => [...new Set(props.defaultValue)]);
  const controlled = useMemo(() => props.value === undefined ? undefined : [...new Set(props.value)], [props.value]);
  const [value, change] = useControllable(controlled, initial, props.onValueChange);
  const resetting = useNativeReset(root, props.form, props.value === undefined ? () => change([...initial]) : undefined);
  assertChoiceValues(props.items);

  /** @param next - Selection proposed by Ark or a bulk action. */
  function update(next: readonly string[]) {
    if (disabled || readOnly || resetting.current) return;
    const unique = [...new Set(next)];
    if (unique.length === value.length && unique.every((item, index) => value[index] === item)) return;
    change(unique);
  }
  return { value, update, disabled, readOnly, invalid };
}
