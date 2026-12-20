import { defaultControlSize } from "../components/control";

/** Defaults that affect trigger geometry, list density and popup position. */
export const selectDefaults = Object.freeze({
  size: defaultControlSize, variant: "outline", width: "160px", border: "none", placement: "bottom-start",
  portalled: true, layerOffset: 0, disabled: false, invalid: false, required: false, readOnly: false
} as const);

/** Initial dialog visibility, focus and exit behavior across framework adapters. */
export const dialogRootDefaults = Object.freeze({
  defaultOpen: false, role: "dialog", modal: true, trapFocus: true, preventScroll: true, restoreFocus: true,
  closeOnEscape: true, closeOnInteractOutside: true, lazyMount: true, unmountOnExit: true
} as const);

/** Standard task surface, independent of its host portal. */
export const dialogSurfaceDefaults = Object.freeze({
  as: "div", size: "medium", portalled: true, showBackdrop: true, showClose: true, busy: false
} as const);

/** Layout and navigation shared by composed single-row toolbars. */
export const toolbarDefaults = Object.freeze({
  orientation: "horizontal", variant: "plain", align: "center", scrollbar: "hidden", loopFocus: true, preserveFocus: false
} as const);
