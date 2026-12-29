import type { QuireKitToolbarEntry } from "@quirekit/ui/shared";
import type { EditorToolbarContribution, EditorToolbarPlugin } from "./types";

/**
 * @param base - Current command projection, including disabled and checked states.
 * @param plugins - Host contributions, in installation order.
 * @param tab - Active tab value.
 * @returns A projection without mutating shared definitions or leaving empty groups.
 */
export function composeEditorToolbar(base: readonly QuireKitToolbarEntry[], plugins: readonly EditorToolbarContribution[] | undefined, tab: string) {
  let result = base;
  for (const plugin of plugins ?? []) {
    if (plugin.tab && plugin.tab !== tab) continue;
    if (!plugin.items?.length && !plugin.hide?.length) continue;
    const added = new Map(plugin.items?.map(item => [item.value, item]));
    const hidden = new Set(plugin.hide);
    /** @param entries - A single toolbar level. @returns Remaining controls in document order. */
    function merge(entries: readonly QuireKitToolbarEntry[]): QuireKitToolbarEntry[] {
      const next: QuireKitToolbarEntry[] = [];
      for (const entry of entries) {
        const item = added.get(entry.value) ?? entry;
        added.delete(entry.value);
        if (hidden.has(entry.value)) continue;
        if (item.kind === "separator" && (!next.length || next.at(-1)?.kind === "separator")) continue;
        if (item.kind === "group" && item.children) {
          const children = merge(item.children);
          if (children.length) next.push({ ...item, children });
        } else next.push(item);
      }
      if (next.at(-1)?.kind === "separator") next.pop();
      return next;
    }
    result = [...merge(result), ...Array.from(added.values()).filter(item => !hidden.has(item.value))];
  }
  return result;
}

/**
 * @param plugins - Host plugins, with later handlers taking precedence.
 * @param tab - Current tab.
 * @param value - Stable control or menu value.
 * @returns A plugin owning this intent, if any.
 */
function editorToolbarOwner<Engine>(plugins: readonly EditorToolbarPlugin<Engine>[] | undefined, tab: string, value: string) {
  if (!plugins) return;
  for (let i = plugins.length - 1; i >= 0; i--) {
    const plugin = plugins[i]!;
    if ((!plugin.tab || plugin.tab === tab) && plugin.commands && Object.hasOwn(plugin.commands, value)) return plugin;
  }
}

/**
 * @param entries - Controls of the active product tab.
 * @param plugins - Optional host plugins.
 * @param tab - Active product tab id.
 * @param locked - Current edit lock, including transient session locks.
 * @returns Projected controls and an intent router for any framework.
 */
export function bindEditorToolbar<Engine>(entries: readonly QuireKitToolbarEntry[], plugins: readonly EditorToolbarPlugin<Engine>[] | undefined,
  tab: string, locked: boolean) {
  const items = composeEditorToolbar(entries, plugins, tab);
  /** @param entry - A single toolbar control. @returns Permission-adjusted control. */
  function guard(entry: QuireKitToolbarEntry): QuireKitToolbarEntry {
    const owner = editorToolbarOwner(plugins, tab, entry.value);
    if (owner && !owner.readOnly) return { ...entry, disabled: true };
    return entry.children ? { ...entry, children: entry.children.map(guard) } : entry;
  }
  return {
    items: locked && plugins?.length ? items.map(guard) : items,
    /** @param engine - Live session. @param value - Command key. @param fallback - Product handler. @returns Command result. */
    execute(engine: Engine, value: string, fallback: (value: string) => unknown) {
      const owner = editorToolbarOwner(plugins, tab, value);
      if (!owner) return fallback(value);
      if (!locked || owner.readOnly) return owner.commands![value]!(engine);
    }
  };
}
