import type { QuireEditor } from "@quirekit/core";
import { createMountedPointerSelectionRenderer } from "../lifecycle/selection-render";
import type { MountedPaginatedRuntime } from "./types";

/**
 * @param runtime - Interaction authority for the current view.
 * @returns The innermost story that owns the visible selection.
 */
export function activeStorySource({ interaction }: MountedPaginatedRuntime) {
  return interaction.getDrawingTextEditingSession()?.interactionTarget.source?.sourceId
    ?? interaction.getHeaderFooterEditingSession()?.sourceId;
}

/**
 * Keep target changes, pointer selection and story editing on the same runtime.
 * @param runtime - Initialized page presentation.
 * @param editor - Authoritative editor state.
 * @param focus - Focus the mounted backend.
 * @param readSurface - Latest accepted backend geometry.
 * @returns Backend-independent pointer bindings.
 */
export function paginatedPointerBindings<Surface>(runtime: MountedPaginatedRuntime, editor: QuireEditor,
  focus: () => void, readSurface: () => Surface | undefined) {
  const { interaction, updates } = runtime;
  const { widgetEvents, getInputBinding, getInteractionTarget, setInteractionTarget, setSelectionGeometryContext,
    prepareHeaderFooterPointerSelection, handleDrawingCreationPointer, isDrawingCreationActive } = interaction;
  return {
    focus, widgetEvents, getInputBinding, getInteractionTarget, setInteractionTarget, setSelectionGeometryContext,
    prepareHeaderFooterPointerSelection, handleDrawingCreationPointer, isDrawingCreationActive,
    getRenderState: () => {
      const surfaceState = readSurface(), { renderResult } = runtime;
      return renderResult && surfaceState ? { renderResult, surfaceState } : null;
    },
    renderSelection: createMountedPointerSelectionRenderer(
      () => updates.flush(), () => runtime.renderResult?.layoutSnapshot.state === editor.state,
      () => updates.request({ reason: "selection" })
    )
  };
}

/**
 * Font changes invalidate measurement. Decoded image pixels only invalidate paint.
 * @param live - Lookup deferred until the view is initialized and still mounted.
 * @returns Font and image resource listeners shared by both backends.
 */
export function paginatedResourceBindings(live: () => MountedPaginatedRuntime | undefined) {
  return {
    // Font events may arrive while the constructor is initializing the runtime.
    onFontSetChange: () => queueMicrotask(() => live()?.renderFlow.refreshDocument("manual")),
    onImageStateChange: () => live()?.updates.request({ reason: "image-paint" })
  };
}
