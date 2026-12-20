import { protectSelection, searchHierarchy } from "@quirekit/ui/shared";
import { useState } from "react";
import { QuireListbox } from "../../navigation/listbox/listbox";
import { useQuireKitMessages } from "../../providers/context";
import { QuireTreeView } from "../tree/tree";
import { PickerField } from "./field";
import { useHierarchy } from "./state";
import type { QuireTreeSelectProps } from "./types";

/** @param props - Tree selection, search and expansion settings. @returns A selectable tree with full-path search. */
export function QuireTreeSelect(props: QuireTreeSelectProps) {
  const state = useHierarchy(props);
  const { label, selectionMode = "single", leafOnly = false, expandedValue, defaultExpandedValue, onExpandedValueChange } = props;
  const { value, nodes, entries, query, commit, setOpen } = state;
  const text = useQuireKitMessages("hierarchyPicker");
  const [local, expand] = useState(() => [...(defaultExpandedValue ?? [])]);
  const multiple = selectionMode === "multiple";
  const candidates = entries.filter(entry => !(leafOnly || multiple) || entry.leaf);

  /** @param next - Ark's selection or checked descendants. */
  function select(next: string[]) {
    if (multiple) { commit(protectSelection(next, value, candidates)); return; }
    const id = next[0];
    if (!id || !candidates.some(entry => entry.node.id === id && !entry.node.disabled)) return;
    commit([id]);
    setOpen(false);
  }

  return <PickerField state={state}>
    <div className="qk-hierarchy-picker__viewport">
      {query.trim() ? <QuireListbox label={text.searchResults(label)} hideLabel value={value} selectionMode={selectionMode}
        items={searchHierarchy(candidates, query).map(entry => ({ value: entry.node.id, label: entry.text, disabled: !!entry.node.disabled }))}
        onValueChange={select} empty={text.noMatches} /> :
        nodes.length ? <QuireTreeView label={label} nodes={nodes} checkable={multiple} checkedValue={value}
          selectedValue={multiple ? [] : value} expandedValue={expandedValue ?? local}
          expandOnClick={multiple || leafOnly} showIndentGuides={false} onCheckedValueChange={select}
          onSelectedValueChange={next => { if (!multiple) select(next); }}
          onExpandedValueChange={next => { if (expandedValue === undefined) expand(next); onExpandedValueChange?.(next); }} />
          : <p className="qk-hierarchy-picker__empty">{text.empty}</p>}
    </div>
  </PickerField>;
}
