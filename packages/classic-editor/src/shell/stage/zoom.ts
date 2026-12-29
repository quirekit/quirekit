import type { ClassicEditorUiController, ClassicEditorZoomMode } from "../../types";

/**
 * @param english - Interface language of this editor instance.
 * @param zoom - Effective percentage reported by the reading stage.
 * @param mode - Current manual or fitted intent.
 * @returns Localized status bar entries and the selected item.
 */
export function classicZoomControls(english: boolean, zoom: number, mode: ClassicEditorZoomMode) {
  return {
    label: english ? "Zoom" : "缩放",
    outLabel: english ? "Zoom out" : "缩小",
    inLabel: english ? "Zoom in" : "放大",
    value: mode === "manual" ? String(zoom) : mode,
    step: 10,
    percent: zoom,
    includeEffective: true,
    modes: [
      { value: "fit-content", label: english ? "Fit text" : "适应正文" },
      { value: "fit-width", label: english ? "Fit width" : "适应页宽" },
      { value: "fit-page", label: english ? "Fit page" : "整页" }
    ]
  };
}

/**
 * @param ui - Instance owning the reading preference.
 * @param value - Numeric percentage or automatic strategy selected by the user.
 */
export function selectClassicZoom(ui: ClassicEditorUiController, value: string | undefined): void {
  if (value === "fit-width" || value === "fit-page" || value === "fit-content") ui.setZoomMode(value);
  else if (value !== undefined) ui.setZoom(Number(value));
}
