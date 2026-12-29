import type { ClassicEditorContextMenuItemContribution, ClassicEditorText } from "@classic/types";
import type { QuireKitMenuEntry } from "@quirekit/ui";

/**
 * @param entry - Menu row.
 * @returns The row; a submenu whose items all repeat its own icon keeps it on the parent only.
 */
export function withoutRepeatedIcons(entry: QuireKitMenuEntry): QuireKitMenuEntry {
  return entry.kind === "submenu" && entry.children!.every(child => child.icon === entry.icon)
    ? { ...entry, children: entry.children!.map(({ icon: _icon, ...child }) => child) } : entry;
}

/**
 * Group applicable actions without depending on a framework or the host's dispatch mechanism.
 * @param items - Contributions in display order.
 * @param text - Resolve product copy in the active language.
 * @param project - Action state and any title specific to this hit.
 * @returns Component library menu entries.
 */
export function projectClassicContextMenu<T extends Pick<ClassicEditorContextMenuItemContribution,
  "id" | "label" | "title" | "section" | "submenu" | "submenuIcon" | "icon" | "tone" | "shortcut">>(
  items: readonly T[],
  text: (value: ClassicEditorText) => string,
  project: (item: T) => Pick<QuireKitMenuEntry, "disabled" | "checked"> & { label?: string }
): QuireKitMenuEntry[] {
  const options: QuireKitMenuEntry[] = [];
  const submenus = new Map<string, QuireKitMenuEntry[]>();
  let section: string | undefined;
  for (const item of items) {
    const state = project(item);
    const label = state.label ?? text(item.label);
    const title = item.title === undefined ? undefined : text(item.title);
    const option: QuireKitMenuEntry = {
      ...state, value: item.id, label,
      ...(item.icon === undefined ? {} : { icon: item.icon }),
      ...(item.tone === undefined ? {} : { tone: item.tone }),
      ...(item.shortcut === undefined ? {} : { shortcut: text(item.shortcut) }),
      // Disabled rows render the reason on a second line. Keep only explanatory titles.
      ...(title && title !== label ? { reason: title } : {})
    };
    if (options.length && item.section !== section) {
      options.push({ kind: "separator", value: `separator:${item.id}`, label: "" });
      submenus.clear();
    }
    section = item.section;
    if (item.submenu === undefined) {
      options.push(option);
      continue;
    }
    const parent = text(item.submenu);
    const children = submenus.get(parent);
    if (children) children.push(option);
    else {
      const rows = [option];
      submenus.set(parent, rows);
      const icon = item.submenuIcon ?? item.icon;
      options.push({ kind: "submenu", value: `submenu:${item.id}`, label: parent, children: rows,
        ...(icon === undefined ? {} : { icon }),
        ...(item.tone === undefined ? {} : { tone: item.tone }) });
    }
  }
  return options.map(withoutRepeatedIcons);
}
