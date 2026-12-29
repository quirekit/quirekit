import { classicDocumentDefaults } from "../extensions/assembly/session";
import { defaultTheme } from "@quirekit/ui";
import type { QuireAnyExtension } from "@quirekit/core";
import type { ClassicEditorFeatureOptions, ClassicEditorPreset, ClassicEditorPresetContext } from "../types";
import { classicCanvasView, classicSvgView } from "./views";

/** Product-neutral feature defaults for the Classic Editor shell. */
export const defaultClassicEditorFeatures: Readonly<ClassicEditorFeatureOptions> =
  Object.freeze({});

/** @param kit Ordered document extensions for the current host.
 * @returns Default Classic assembly, without importing the user interface of any host.
 */
export function classicExtensionPreset(kit: QuireAnyExtension): ClassicEditorPreset {
  return Object.freeze({
    id: "classic",
    features: defaultClassicEditorFeatures,
    theme: defaultTheme,
    /**
     * Resolves the generic Core and mounted View extension assembly.
     *
     * @param context - Product feature and viewport context.
     * @returns Ordered ordinary QuireKit extensions.
     */
    resolveExtensions(context: ClassicEditorPresetContext) {
      return [
        ...classicDocumentDefaults(kit),
        classicCanvasView(context.theme, context.workspaceViewport, context.canvasRuntime),
        classicSvgView(context.theme, context.svgRuntime)
      ];
    }
  });
}
