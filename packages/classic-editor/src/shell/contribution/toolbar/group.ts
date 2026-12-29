import type { QuireKitToolbarEntry } from "@quirekit/ui/shared";

/**
 * Keep separators outside groups, so group spacing, keyboard navigation and
 * overflow measurements all follow the same structure in both adapters.
 * @param id - Contributing group.
 * @param label - Resolved accessible name.
 * @param children - Active controls.
 * @param separated - Whether the group follows another task.
 * @returns Public toolbar entries, including the preceding divider if needed.
 */
export function classicToolbarGroup(id: string, label: string, children: readonly QuireKitToolbarEntry[], separated: boolean): QuireKitToolbarEntry[] {
  const entries: QuireKitToolbarEntry[] = [];
  if (separated) entries.push({ value: `separator:${id}`, label: "", kind: "separator" });
  entries.push({ value: `group:${id}`, label, kind: "group", children });
  return entries;
}
