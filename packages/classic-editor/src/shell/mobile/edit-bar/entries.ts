import type { QuireKitEditBarEntry, QuireKitToolbarEntry, QuireKitToolbarRow } from "@quirekit/ui";
import type { ClassicEditorMobileGroupPlacement, ClassicEditorRibbonTabContribution } from "../../../types";
import type { ResolvedClassicEditorCommandBarGroup } from "../../contribution/command-bar";

/** Built-in task whose groups form the edit bar's Insert panel. */
const insertTabId = "insert";

/** Classic registry facts and copy projected onto the edit bar. */
export interface ClassicEditBarSource {
  /** Visible ordinary tasks in ribbon order. */
  readonly tabs: readonly ClassicEditorRibbonTabContribution[];
  /** Resolved ribbon groups in display order. */
  readonly groups: readonly ResolvedClassicEditorCommandBarGroup[];
  /** Projects groups onto Toolbar entries through the shared ribbon adapter. */
  readonly project: (groups: readonly ResolvedClassicEditorCommandBarGroup[]) => readonly QuireKitToolbarEntry[];
  /** Resolves a task's visible label. */
  readonly tabLabel: (tab: ClassicEditorRibbonTabContribution) => string;
  /** Entry names in the current interface language. */
  readonly labels: { readonly text: string; readonly paragraph: string; readonly insert: string; readonly outline: string };
  /** Whether the left outline panel is installed. */
  readonly outline: boolean;
  /** Open panel; only its rows are projected, so typing does not rebuild hidden panels. */
  readonly active: string | null;
}

/**
 * Lists the groups shown by one edit-bar panel, or by the top bar for `history`,
 * in edit-bar order: groups and their controls follow `mobileOrder`, then `order`.
 *
 * @param panel - Edit-bar entry value, or `history`.
 * @param groups - Resolved ribbon groups in display order.
 * @returns Groups of that panel with their controls in edit-bar order.
 */
export function classicEditBarPanelGroups(panel: string, groups: readonly ResolvedClassicEditorCommandBarGroup[]): readonly ResolvedClassicEditorCommandBarGroup[] {
  const tabId = panel === "insert" ? insertTabId : panel.startsWith("tab:") ? panel.slice(4) : undefined;
  const named = panel === "text" || panel === "paragraph" || panel === "history";
  // An item's own placement overrides its group's, so one group can feed two places.
  const belongs = (group: ResolvedClassicEditorCommandBarGroup, placement: ClassicEditorMobileGroupPlacement | undefined): boolean =>
    named ? placement === panel : tabId !== undefined && placement === undefined && group.tabId === tabId;
  return groups
    .map(group => ({ ...group, items: group.items.filter(item => belongs(group, item.mobile ?? group.mobile))
      .sort((left, right) => rank(left.mobileOrder ?? left.order) - rank(right.mobileOrder ?? right.order)) }))
    .filter(group => group.items.length > 0)
    .sort((left, right) => rank(left.mobileOrder) - rank(right.mobileOrder));
}

/** @param order - Declared order, if any. @returns Sort key placing undeclared entries last while keeping their relative order. */
function rank(order: number | undefined): number {
  return order ?? Number.MAX_SAFE_INTEGER;
}

/**
 * Projects the Classic ribbon onto edit-bar entries: Text, Paragraph and Insert on
 * the bar, the outline action, and every other task behind More.
 *
 * @param source - Registry facts, projection and copy.
 * @returns Entries in their fixed bar order.
 */
export function createClassicEditBarEntries(source: ClassicEditBarSource): readonly QuireKitEditBarEntry[] {
  const entry = (value: string, label: string, extra: Partial<QuireKitEditBarEntry>): QuireKitEditBarEntry[] => {
    const groups = classicEditBarPanelGroups(value, source.groups);
    if (groups.length === 0) return [];
    return [{ value, label, ...extra, panel: value === source.active ? classicEditBarRows(source.project(groups)) : [] }];
  };
  return [
    ...entry("text", source.labels.text, { text: "Aa" }),
    ...entry("paragraph", source.labels.paragraph, { icon: "paragraph" }),
    ...entry("insert", source.labels.insert, { icon: "plus" }),
    ...(source.outline ? [{ value: "outline", label: source.labels.outline, icon: "documentOutline" }] : []),
    ...source.tabs.filter(tab => tab.id !== insertTabId)
      .flatMap(tab => entry(`tab:${tab.id}`, source.tabLabel(tab), { placement: "more" }))
  ];
}

/**
 * Lists projected ribbon entries as panel rows, one per group, keeping each
 * group's accessible name; the panel flows their controls continuously.
 *
 * @param entries - Projected ribbon entries of one panel.
 * @returns Panel rows in entry order, without separators or hidden entries.
 */
export function classicEditBarRows(entries: readonly QuireKitToolbarEntry[]): readonly QuireKitToolbarRow[] {
  return entries.filter(entry => entry.kind !== "separator" && entry.hidden !== true)
    .map(entry => ({ value: entry.value, label: entry.label, items: [entry] }));
}
