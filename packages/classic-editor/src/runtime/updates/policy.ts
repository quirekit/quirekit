import type { QuireEditor } from "@quirekit/core";
import type { ClassicEditorUpdateOptions, ClassicEditorPreset, QuireKitTheme } from "../../types";

/**
 * Separates presentation/input changes from schema and resource reassembly.
 * @param update - Requested consumer update.
 * @param preset - Preset owning the current session.
 * @param theme - Current theme identity.
 * @param editor - Mounted Core whose registered adapters can replace the primary view.
 * @returns Whether the current Core can remain authoritative.
 */
export function canRetainClassicEditorSession(
  update: ClassicEditorUpdateOptions,
  preset: ClassicEditorPreset,
  theme: QuireKitTheme,
  editor?: QuireEditor
): boolean {
  // A backend-only change can keep history and plugin state when this session
  // already provides the target adapter. Layout options still rebuild the preset.
  const backend = update.view?.backend;
  const canSwitch = backend !== undefined && Object.keys(update.view ?? {}).every(key => key === "backend")
    && editor?.mountedView !== undefined && editor.extensionManager.viewAdapters.some(adapter => adapter.mode === backend);
  return Object.entries(update).every(([name, value]) => value === undefined
    || name === "locale" || name === "editable" || name === "theme" || (name === "view" && canSwitch))
    && (update.theme === undefined || update.theme === theme || preset.updatePresentation !== undefined);
}
