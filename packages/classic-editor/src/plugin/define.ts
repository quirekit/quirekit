import type { ClassicEditorPlugin, ClassicSessionPlugin } from "../types";

/**
 * Defines a Classic Editor plugin while preserving literal contribution types.
 *
 * @param plugin - Product plugin declaration.
 * @returns The same declaration for composition in presets or instance options.
 */
export function defineClassicEditorPlugin<Plugin extends ClassicEditorPlugin>(
  plugin: Plugin
): Plugin {
  if (plugin.id.trim().length === 0) {
    throw new RangeError("Classic Editor plugin ids must not be empty.");
  }

  return plugin;
}

/** Typed view of the same identity helper for consumers targeting both frameworks. */
export const defineClassicSessionPlugin: <Plugin extends ClassicSessionPlugin>(plugin: Plugin) => Plugin = defineClassicEditorPlugin;

/**
 * @param plugins - Validated, audience-visible plugins in installation order.
 * @returns Standard toolbar contributions without bringing in either shell.
 */
export function classicSessionTools(plugins: readonly ClassicEditorPlugin[]) {
  return plugins.flatMap(plugin => plugin.toolbarPlugins ?? []);
}
