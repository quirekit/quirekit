import { defaultControlSize } from "../components/control";

import { dialogSurfaceDefaults, selectDefaults } from "./defaults";
import type { QuireKitDialogLength } from "../components/dialog";
import type { ButtonPresentation, DialogDimensions, SelectSurface } from "./types";

/**
 * @param options - Labelled or icon-only button presentation.
 * @returns Native state and class names used by both renderers.
 */
export function buttonPresentation(options: ButtonPresentation) {
  const { size = defaultControlSize, color = "neutral", variant = "ghost", shape, disabled = false, busy = false, block } = options;
  const inline = shape !== undefined && options.inline;
  const tone = `qk-button--${color}-${variant}`;
  const classes = inline
    ? ["qk-button", "qk-icon-button", `qk-button--${color}-text`, "qk-icon-button--inline"]
    : shape
      ? ["qk-button", "qk-icon-button", tone, `qk-icon-button--${size}`, shape === "circle" && "qk-icon-button--circle"]
      : ["qk-button", tone, `qk-button--${size}`, variant === "link" && "qk-button--link", variant === "text" && "qk-button--text", block && "qk-button--block"];
  return {
    className: !shape && options.layout === "content" ? "qk-button-content" : classes.filter(Boolean).join(" "),
    iconClass: inline && !busy ? "qk-button__icon" : `qk-button__icon qk-button__icon--${size}`,
    trailingClass: `qk-button__trailing qk-button__trailing--${size}`,
    attributes: {
      "data-scope": "button",
      "data-part": "root",
      disabled: disabled || busy,
      "aria-busy": busy || undefined,
      "data-state": busy ? "busy" : undefined
    }
  };
}

/** Native close triggers retain Ark's focus and dismissal behavior with the same inline text button as panel headers. */
export const panelCloseClass = buttonPresentation({ shape: "rounded", inline: true }).className + " qk-panel-close";

/**
 * @param value - Pixel count or CSS length.
 * @returns CSS length.
 */
function cssLength(value: QuireKitDialogLength): string {
  return typeof value === "number" ? `${value}px` : value;
}

/**
 * @param options - Preset and optional per-axis overrides.
 * @returns Modifier classes and explicit CSS variables.
 */
export function dialogDimensions({ size = dialogSurfaceDefaults.size, width, height }: DialogDimensions) {
  const autoHeight = height === "auto" || (size === "auto" && height === undefined);
  const autoWidth = size === "auto" && width === undefined;
  return {
    className: [`qk-dialog__content--${size}`, autoHeight && "qk-dialog__content--auto-height",
      autoWidth && "qk-dialog__content--auto-width"].filter(Boolean).join(" "),
    style: {
      ...(width === undefined ? {} : { "--qk-dialog-width": cssLength(width) }),
      ...(height === undefined || height === "auto" ? {} : { "--qk-dialog-height": cssLength(height) })
    }
  };
}

/**
 * @param options - Trigger and list appearance.
 * @param modal - Whether the owning overlay is a modal dialog.
 * @returns List classes and optional stacking override relative to the owner.
 */
export function selectSurface(options: SelectSurface, modal: boolean) {
  const { size = selectDefaults.size, border = selectDefaults.border, layerOffset = selectDefaults.layerOffset, contentDensity } = options;
  const density = contentDensity ?? (size !== "lg" && size !== "xl" ? "compact" : "regular");
  const base = modal ? "--qk-layer-modal" : "--qk-layer-overlay";
  return {
    contentClass: `qk-select__content qk-select__content--${density} qk-select__content--border-${border}`,
    positionerClass: "qk-select__positioner" + (modal ? " qk-select__positioner--modal" : ""),
    positionerStyle: layerOffset === 0 ? undefined : {
      "--qk-select-layer": `calc(var(${base}) + ${layerOffset + (modal ? 1 : 0)})`
    }
  };
}
