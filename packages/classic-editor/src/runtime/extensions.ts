import type { QuireAnyExtension } from "@quirekit/core";
import { defaultTheme } from "@quirekit/ui";
import { collectClassicEditorPluginExtensions, resolveClassicEditorSurfaceMode } from "../plugin/registry/audience";
import { resolveClassicEditorFeatures } from "../plugin/registry/features";
import { classicExtensionPreset } from "../preset/extensions";
import { createClassicKit } from "../extensions/assembly/kit";
import { createClassicSessionExtensions } from "../extensions/assembly/session";
import type {
  ClassicEditorExtensionOptions,
  ClassicEditorPlugin,
  ClassicEditorSurfaceMode
} from "../types";

/**
 * Orders the extensions one Classic instance installs: preset, instance, then plugin extensions.
 * Mounting and headless resolution share it, so both produce the same schema and plugin order.
 *
 * @param presetExtensions - Extensions resolved by the preset.
 * @param extensions - Instance extensions.
 * @param plugins - Preset and instance plugins, in installation order.
 * @param surfaceMode - Resolved product surface mode.
 * @returns Ordered extensions.
 */
export function assembleClassicEditorExtensions(
  presetExtensions: readonly QuireAnyExtension[],
  extensions: readonly QuireAnyExtension[],
  plugins: readonly ClassicEditorPlugin[],
  surfaceMode: ClassicEditorSurfaceMode
): QuireAnyExtension[] {
  return createClassicSessionExtensions(presetExtensions, extensions, collectClassicEditorPluginExtensions(plugins, surfaceMode));
}

/**
 * Resolves the extensions a Classic instance with these options installs, without a DOM or a view.
 * A collaboration server builds its room editor from them so the schema and rules match the browser.
 *
 * @param options - The same preset, features, plugins, extensions and surface mode passed to `createClassicEditor`.
 * @returns Ordered extensions; their views stay unmounted in an editor created without an element.
 */
export function resolveClassicEditorExtensions(options: ClassicEditorExtensionOptions = {}): QuireAnyExtension[] {
  const preset = options.preset ?? classicExtensionPreset(createClassicKit());
  // Views read the viewport only after mounting; a headless editor never mounts one.
  const detachedViewport = Object.freeze({}) as HTMLElement;
  const presetExtensions = preset.resolveExtensions({
    features: resolveClassicEditorFeatures(preset.features, options.features),
    theme: options.theme ?? preset.theme ?? defaultTheme,
    workspaceViewport: detachedViewport,
    backend: options.view?.backend ?? "canvas",
    canvasRuntime: {},
    svgRuntime: {}
  });
  return assembleClassicEditorExtensions(
    presetExtensions,
    options.extensions ?? [],
    [...(preset.plugins ?? []), ...(options.plugins ?? [])],
    resolveClassicEditorSurfaceMode(options.surfaceMode)
  );
}
