import type { QuireKitMenuEntry, QuireKitToolbarCollapse, QuireKitToolbarEntry } from "@quirekit/ui/shared";
import { classicToolbarGroup } from "../group";
import type { ClassicEditorBilingualText } from "../../../../types/base";
import type { ClassicRibbonArrangement, ClassicRibbonLayout, ClassicRibbonMenuPlacement, ClassicRibbonRowPlacement, ClassicRibbonSection } from "../../../../types/contributions/ribbon-layout";
import { findMenuRow, pickMenuRows } from "./rows";

/**
 * Arranges the controls of one tab for the desktop ribbon.
 *
 * Controls keep their own values, state and handlers; only their neighbours change. A control the layout does not
 * know, such as one from a plugin, stands before "more" and is the first to collapse into it.
 *
 * @param entries - Contributed groups and controls of the tab.
 * @param layout - Placement shared by every host.
 * @param host - Language and chrome of the editor.
 * @returns Toolbar entries, with those of "more" marked `collapse: "always"`.
 */
export function arrangeClassicRibbon(entries: readonly QuireKitToolbarEntry[], layout: ClassicRibbonLayout,
  { locale, fileMenu, identify = value => value }: ClassicRibbonArrangement): readonly QuireKitToolbarEntry[] {
  const pool = new Map<string, QuireKitToolbarEntry>();
  for (const entry of flatten(entries)) pool.set(identify(entry.value), entry);
  const omitted = new Set([...layout.omit ?? [], ...fileMenu ? layout.fileMenu ?? [] : []]);
  const collapse = new Map<string, QuireKitToolbarCollapse>([
    ...(layout.collapseFirst ?? []).map(id => [id, "first"] as const), ...(layout.pinned ?? []).map(id => [id, "never"] as const)
  ]);
  const placed = new Set<string>();
  const taken = new Map<string, Set<string>>();

  /** @param text - Product copy. @returns Label in the interface language. */
  const say = (text: ClassicEditorBilingualText | undefined) => text?.[locale] ?? "";

  /** @param owner - Menu. @param rows - Values shown elsewhere. */
  function take(owner: string, rows: readonly string[]): void {
    const values = taken.get(owner) ?? new Set();
    rows.forEach(value => values.add(value));
    taken.set(owner, values);
  }

  /** @param item - Placement in the row or in a menu. @returns The control, or nothing when it is absent or already placed. */
  function place(item: ClassicRibbonRowPlacement): readonly QuireKitToolbarEntry[] {
    if (typeof item === "string") return place({ control: item });
    if ("rows" in item) {
      const owner = pool.get(item.rows);
      const items = pickMenuRows(owner?.items, value => item.of.includes(identify(value)));
      if (!owner || !items.length) return [];
      take(item.rows, item.of);
      return [{ ...rest(owner), value: `${owner.value}:${item.of[0]}`, kind: "menu", inline: true, items }];
    }
    if ("submenu" in item) {
      const owner = pool.get(item.submenu);
      if (!owner?.items) return [];
      if (item.of === undefined) {
        placed.add(item.submenu);
        return [{ ...rest(owner), kind: "menu", items: owner.items }];
      }
      const group = findMenuRow(owner.items, item.of);
      if (!group) return [];
      take(item.submenu, [item.of]);
      const { icon: _icon, iconData: _data, ...named } = rest(owner);
      return [{ ...named, ...(item.icon && { icon: item.icon }), value: `${owner.value}:${item.of}`, label: group.label, text: group.label, kind: "menu", items: [{ ...group, label: "" }] }];
    }
    const entry = pool.get(item.control);
    if (!entry || placed.has(item.control)) return [];
    placed.add(item.control);
    const { icon, iconData, ...plain } = entry;
    const symbol = item.icon === undefined ? { ...(icon !== undefined && { icon }), ...(iconData !== undefined && { iconData }) }
      : item.icon === null ? {} : { icon: item.icon };
    const label = say(item.label);
    const leaves = collapse.get(item.control);
    return [item.icon === undefined && !label && !leaves ? entry
      : { ...plain, ...symbol, ...(label && { text: label }), ...(leaves && { collapse: leaves }) }];
  }

  /** @param sections - Rows by purpose. @returns Toolbar groups; sections without a present control are left out. */
  function rows(sections: readonly ClassicRibbonSection[]): QuireKitToolbarEntry[] {
    return sections.flatMap(({ id, label, items }) => {
      const children = items.flatMap(item => place(item));
      return children.length ? [{ value: id, label: say(label), kind: "group", children } satisfies QuireKitToolbarEntry] : [];
    });
  }

  /** @param item - Merged menu. @returns Its button, or nothing when none of its rows is present. */
  function menu({ menu: value, label, icon, keepOpen, sections }: ClassicRibbonMenuPlacement): QuireKitToolbarEntry[] {
    const children = rows(sections);
    return children.length ? [{ value, label: say(label), text: say(label), icon, kind: "menu", trigger: "disclosure", tooltip: say(label), children,
      attributes: { "data-ribbon-menu": value }, overlayProps: { ...(keepOpen && { closeOnSelect: false }), contentAttributes: { lang: locale } } }] : [];
  }

  const row = layout.row.map(({ id, label, items }) => ({ id, label: say(label),
    items: items.flatMap(item => typeof item !== "string" && "menu" in item ? menu(item) : place(item)) }));
  const more = rows(layout.more).map((entry): QuireKitToolbarEntry => ({ ...entry, collapse: "always" }));
  // Whatever the layout does not name stays reachable, including rows added to a menu it takes apart.
  const others = [...pool].flatMap(([id, entry]): readonly QuireKitToolbarEntry[] => {
    if (placed.has(id) || omitted.has(id) || entry.kind === "separator") return [];
    const used = taken.get(id);
    if (!used) return [entry];
    const items = pickMenuRows(entry.items, value => !used.has(identify(value)) && !omitted.has(identify(value)), used);
    return items.length ? [{ ...entry, items }] : [];
  });
  const kept = others.filter(entry => entry.collapse !== "always").map(entry => entry.collapse ? entry : { ...entry, collapse: "first" as const });
  return [
    ...[...row, { id: "plugins", label: "", items: kept }].filter(group => group.items.length)
      .flatMap(({ id, label, items }, index) => classicToolbarGroup(id, label, items, index > 0)),
    ...more, ...others.filter(entry => entry.collapse === "always")
  ];
}

/** @param entries - Contributed level. @param disabled - Whether an enclosing group is unavailable. @returns Controls without their groups. */
function flatten(entries: readonly QuireKitToolbarEntry[], disabled = false): readonly QuireKitToolbarEntry[] {
  return entries.flatMap(entry => entry.kind === "group" && entry.collapse !== "always"
    ? flatten(entry.children ?? [], disabled || !!entry.disabled)
    : disabled && !entry.disabled ? [{ ...entry, disabled }] : [entry]);
}

/** @param entry - Menu owner. @returns Its identity and routing without the parts of its own trigger and popup. */
function rest(entry: QuireKitToolbarEntry): Omit<QuireKitToolbarEntry, "items" | "expanded"> & { items?: readonly QuireKitMenuEntry[] } {
  const { items: _items, expanded: _expanded, renderer: _renderer, contentRenderer: _content, ...kept } = entry;
  return kept;
}
