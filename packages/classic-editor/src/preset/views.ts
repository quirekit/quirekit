import { canvasViewExtension, svgViewExtension } from "@quirekit/view";
import type { ClassicEditorPresetContext } from "../types";
import { createClassicWordArtOutline } from "../runtime/document-fonts/wordart";

const padding = { left: 0, top: 16, right: 0, bottom: 16 };

/**
 * @param theme - Theme shared by selection and document objects.
 * @param overrides - Explicit host appearance overrides.
 * @returns Rendering defaults preserving document typography and page geometry.
 */
function presentation(theme: ClassicEditorPresetContext["theme"], overrides: ClassicEditorPresetContext["canvasRuntime"]["surfaceConfig"]) {
  return {
    ...overrides,
    selection: { fillStyle: theme.color.selection.document, ...overrides?.selection },
    objectSelection: {
      outlineStrokeStyle: theme.color.action.primary,
      handleFillStyle: theme.color.surface.page,
      handleStrokeStyle: theme.color.action.primary,
      buttonStrokeStyle: theme.color.border.default,
      buttonIconStrokeStyle: theme.color.icon.secondary,
      ...overrides?.objectSelection
    }
  };
}

/**
 * @param theme - Workspace theme.
 * @param viewport - Host scroll owner.
 * @param runtime - Per-instance media, geometry and renderer events.
 * @returns Canvas view configured for the document workspace.
 */
export function classicCanvasView(theme: ClassicEditorPresetContext["theme"], viewport: HTMLElement,
  runtime: ClassicEditorPresetContext["canvasRuntime"]): ReturnType<typeof canvasViewExtension> {
  return canvasViewExtension({ runtime: {
    ...runtime, pageStack: true, scrollSource: "viewport", scrollViewport: viewport,
    surfaceConfig: presentation(theme, runtime.surfaceConfig), viewportPadding: runtime.viewportPadding ?? padding
  } });
}

/**
 * @param theme - Workspace theme.
 * @param runtime - Per-instance media, geometry and renderer events.
 * @returns SVG view using browser font metrics and the same document presentation.
 */
export function classicSvgView(theme: ClassicEditorPresetContext["theme"], runtime: ClassicEditorPresetContext["svgRuntime"]): ReturnType<typeof svgViewExtension> {
  return svgViewExtension({ runtime: {
    ...runtime, textMeasurementBackend: runtime.textMeasurementBackend ?? "browser",
    surfaceConfig: presentation(theme, runtime.surfaceConfig), viewportPadding: runtime.viewportPadding ?? padding
  } });
}

export { createClassicWordArtOutline };
