import { hierarchyEntries, prepareHierarchy } from "@quirekit/ui/shared";
import { useMemo, useState } from "react";
import { useControl } from "../../fields/shared/control";
import { useControllable } from "../../shared/state";
import type { HierarchyProps } from "./types";

/** @param props - Form and hierarchy contract. @returns Indexed, inherited node state plus independent search and selection. */
export function useHierarchy(props: HierarchyProps) {
  const { field } = useControl();
  const [local, setLocal] = useState(() => [...(props.defaultValue ?? [])]);
  const [visible, setVisible] = useControllable(props.open, props.defaultOpen ?? false, props.onOpenChange);
  const [query, search] = useState("");
  const nodes = useMemo(() => prepareHierarchy(props.nodes), [props.nodes]);
  const entries = useMemo(() => hierarchyEntries(nodes), [nodes]);
  const disabled = props.disabled ?? field?.disabled ?? false;
  const readOnly = props.readOnly ?? field?.readOnly ?? false;
  const required = props.required ?? field?.required ?? false;
  const invalid = props.invalid ?? field?.invalid ?? false;
  const locked = disabled || readOnly;
  const value = props.value ?? local;
  const open = visible && !locked;

  /** @param next - Requested open state. */
  function setOpen(next: boolean) {
    if (next && locked) return;
    if (!next) search("");
    if (visible !== next) setVisible(next);
  }
  /** @param next - Committed identifiers. */
  function commit(next: string[]) {
    if (locked) return;
    if (props.value === undefined) setLocal(next);
    props.onValueChange?.(next);
  }
  /** Restore both the semantic value and the popup after a native form reset. */
  function reset() {
    const next = [...(props.defaultValue ?? [])];
    setLocal(next);
    props.onValueChange?.(next);
    setOpen(false);
  }
  return { settings: props, value, disabled, readOnly, required, invalid, open, setOpen, query, search, nodes, entries, commit, reset };
}
