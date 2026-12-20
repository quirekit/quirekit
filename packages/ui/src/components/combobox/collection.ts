import type {
  QuireKitComboboxFilter,
  QuireKitComboboxGroup,
  QuireKitComboboxItem
} from "./types";

/**
 * Groups visible candidates by first group appearance without changing item order.
 *
 * @param items - Current filtered Combobox candidates.
 * @returns Visible groups whose flattened order matches keyboard navigation.
 */
export function groupComboboxItems(
  items: readonly QuireKitComboboxItem[]
): QuireKitComboboxGroup[] {
  const groups = new Map<string | undefined, QuireKitComboboxItem[]>();
  for (const item of items) {
    const entries = groups.get(item.group) ?? [];
    entries.push(item);
    groups.set(item.group, entries);
  }
  return [...groups].map(([label, entries]) => ({ label, items: entries }));
}

/**
 * Apply locale-sensitive filtering while retaining a custom selection and keyboard order.
 * @param source - Host-provided candidates.
 * @param selected - Current identifier, if any.
 * @param input - Current draft text.
 * @param filter - Search strategy, or none for remote results.
 * @param custom - Whether the draft itself can become a candidate.
 * @returns Filtered items, including the unique custom choice when applicable.
 */
export function comboboxCandidates(source: readonly QuireKitComboboxItem[], selected: string | null | undefined,
  input: string, filter: QuireKitComboboxFilter, custom = false): QuireKitComboboxItem[] {
  const candidates = [...source];
  const current = source.find(item => item.value === selected);
  if (custom && selected && !current) candidates.push({ value: selected, label: selected });
  const draft = input.trim();
  const query = draft.toLocaleLowerCase();
  if (!query || query === (current?.label ?? selected)?.trim().toLocaleLowerCase()) return candidates;
  const items = filter === "none" ? candidates : candidates.filter(item => {
    const text = [item.label, ...(item.keywords ?? [])].join(" ").toLocaleLowerCase();
    return filter === "startsWith" ? text.startsWith(query) : text.includes(query);
  });
  if (custom && !candidates.some(item => item.value === draft || item.label === draft)) {
    items.unshift({ value: draft, label: draft });
  }
  return items;
}

/**
 * @param groups - Groups in their final visual order.
 * @returns Collection settings that keep keyboard navigation in the same order as rendered options.
 */
export function comboboxCollectionOptions(groups: readonly QuireKitComboboxGroup[]) {
  return {
    items: groups.flatMap(group => group.items),
    itemToString: (item: QuireKitComboboxItem) => item.label,
    itemToValue: (item: QuireKitComboboxItem) => item.value,
    isItemDisabled: (item: QuireKitComboboxItem) => item.disabled === true
  };
}
