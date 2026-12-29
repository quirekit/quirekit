import type { QuireKitEditBarEntry, QuireKitToolbarEntry, QuireKitToolbarRow } from "@quirekit/ui";
import type { ClassicEditorMobileGroupPlacement, ClassicEditorRibbonTabContribution } from "../../../types";
import type { ResolvedClassicEditorCommandBarGroup } from "../../contribution/command-bar";

/** Built-in task whose groups form the edit bar's Insert panel. */
const insertTabId = "insert";

/** @param panel - Current editing surface. @returns The ribbon tab responsible for producing its commands. */
export function classicMobileTab(panel: string | null) {
  return panel === "insert" ? "insert" : panel?.startsWith("tab:") ? panel.slice(4) : "home";
}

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
  return selectClassicMobileGroups(panel, groups);
}

/**
 * @param panel - Selected bottom panel, history or a contributed tab.
 * @param groups - Live groups with their framework-specific controls.
 * @returns The ordered subset without cloning any command or renderer.
 */
export function selectClassicMobileGroups<
  Item extends {mobile?: ClassicEditorMobileGroupPlacement | undefined; mobileOrder?: number | undefined; order?: number | undefined},
  Group extends {tabId?: string; mobile?: ClassicEditorMobileGroupPlacement | undefined; mobileOrder?: number | undefined}
>(panel: string, groups: readonly (Group & {items:readonly Item[]})[]) {
  const tabId = panel === insertTabId || panel.startsWith("tab:") ? classicMobileTab(panel) : undefined;
  const named = panel === "text" || panel === "paragraph" || panel === "history";
  // Controls projected for the active tab alone may omit its id.
  // An item's own placement overrides its group's, so one group can feed two places.
  const belongs = (group: Group, placement: ClassicEditorMobileGroupPlacement | undefined): boolean =>
    named ? placement === panel : tabId !== undefined && placement === undefined && (group.tabId ?? tabId) === tabId;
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
  return projectClassicEditBar(source.tabs.map(tab => ({value:tab.id, label:source.tabLabel(tab)})), source.labels, source.outline, value => {
    const groups = classicEditBarPanelGroups(value, source.groups);
    if (!groups.length) return undefined;
    return value === source.active ? classicEditBarRows(source.project(groups)) : [];
  });
}

/**
 * @param tabs - Product contributions in desktop order.
 * @param labels - Translated edit-bar section names.
 * @param outline - Whether an outline owner is mounted.
 * @param rows - Controls for the active task, an empty array for a closed task, or undefined if absent.
 * @returns The same navigation, disclosure paths and icon choices on both runtimes.
 */
export function projectClassicEditBar(tabs: readonly {value:string;label:string}[], labels: ClassicEditBarSource["labels"],
  outline: boolean, rows: (value:string) => readonly QuireKitToolbarRow[] | undefined): readonly QuireKitEditBarEntry[] {
  const entry = (value:string, label:string, extra:Partial<QuireKitEditBarEntry>): QuireKitEditBarEntry[] => {
    const panel = rows(value);
    return panel ? [{value, label, ...extra, panel}] : [];
  };
  return [
    ...entry("text", labels.text, { text: "Aa" }),
    ...entry("paragraph", labels.paragraph, { icon: "paragraph" }),
    ...entry("insert", labels.insert, { icon: "plus" }),
    ...(outline ? [{ value: "outline", label: labels.outline, icon: "documentOutline" }] : []),
    ...tabs.filter(tab => tab.value !== insertTabId)
      .flatMap(tab => entry(`tab:${tab.value}`, tab.label, { placement: "more" }))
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
