import { bindEditorToolbar } from "@quirekit/editor-ui/workspace";
import type { QuireKitToolbarEntry } from "@quirekit/ui";
import { classicSessionTools } from "../../../plugin/define";
import type { ClassicToolbarContext } from "./types";

/**
 * @param adapter - Current product shell.
 * @param tab - Product tab, regardless of presentation.
 * @param entries - Controls from the Classic contribution registry.
 * @returns Portable commands on top of the built-in registry, with current edit permissions.
 */
export function bindSessionTab(adapter: ClassicToolbarContext, tab: string, entries: readonly QuireKitToolbarEntry[]) {
  const context = adapter.model.context;
  return bindEditorToolbar(entries, context && classicSessionTools(context.instance.registry.plugins), tab, !context?.editor.isEditable);
}
