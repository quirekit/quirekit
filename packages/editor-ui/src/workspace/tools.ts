/** A whole editor task uses a bottom drawer when the host cannot fit a desktop dialog. */
export const editorToolDialogBreakpoint = 560;

/**
 * @param state - Current history availability without reading document contents.
 * @param disabled - A product or input lock that blocks both mutations.
 * @param labels - Product translations and platform shortcuts.
 * @returns Command identities shared by graph and document toolbars.
 */
export function projectHistoryTools(state: { canUndo: boolean; canRedo: boolean }, disabled: boolean,
  labels: { undo: string; redo: string; undoHint?: string; redoHint?: string }) {
  return (["undo", "redo"] as const).map(value => {
    const tooltip = value === "undo" ? labels.undoHint : labels.redoHint;
    return { value, icon: value, label: labels[value], disabled: disabled || !(value === "undo" ? state.canUndo : state.canRedo),
      ...(tooltip ? { tooltip } : {}) };
  });
}

/**
 * @param scale - Live zoom multiplier. Pass null for engines that only support relative zoom.
 * @param disabled - Viewport lock, independent of edit permission.
 * @param labels - Localized descriptions for icon and percentage buttons.
 * @param limits - Product zoom limits. Graph editors use 10–300 percent.
 * @returns Available zoom actions in visual order.
 */
export function projectCanvasZoomTools(scale: number | null, disabled: boolean,
  labels: { zoomOut: string; zoomReset: string; zoomIn: string }, limits = { min: 0.1, max: 3 }) {
  return [
    { value: "zoom-out", label: labels.zoomOut, icon: "zoomOut", disabled: disabled || (scale !== null && scale <= limits.min) },
    ...scale === null ? [] : [{ value: "zoom-reset", label: labels.zoomReset, text: `${Math.round(scale * 100)}%`, disabled }],
    { value: "zoom-in", label: labels.zoomIn, icon: "zoomIn", disabled: disabled || (scale !== null && scale >= limits.max) }
  ];
}

/**
 * @param scale - Current viewport multiplier.
 * @param action - Zoom command identity.
 * @returns Requested zoom, before the engine applies its bounds.
 */
export function graphZoom(scale: number, action: "zoom-in" | "zoom-out" | "zoom-reset"): number {
  return action === "zoom-in" ? scale * 1.15 : action === "zoom-out" ? scale / 1.15 : 1;
}

/** @param en - Use English control names. @param locked - Default authorization of mutating actions.
 * @returns A constructor for bilingual product actions. */
export function editorTool(en:boolean,locked:boolean) {
  /** @param value - Intent key. @param icon - Library icon. @param zh - Chinese name. @param english - English name.
   * @param disabled - Availability override. @param compact - Omit the visible label for familiar actions.
   * @returns Accessible command definition. */
  return function action(value:string,icon:string,zh:string,english:string,disabled = locked,compact = false) {
    const label = en ? english : zh;
    return {value,label,icon,...!compact && {text:label},disabled};
  };
}
