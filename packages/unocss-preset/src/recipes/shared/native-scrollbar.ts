/**
 * Styles an existing native scroller with the same small thumb as ScrollArea.
 *
 * @param selector - Scroll owner selector, including any opt-in subtree scope.
 * @returns Static CSS that leaves scrolling and overflow ownership unchanged.
 */
export function createNativeScrollbarCss(selector: string): string {
  return [
    `${selector}{scrollbar-width:thin;scrollbar-color:var(--qk-color-border-subtle) transparent}`,
    // Non-auto standard values override WebKit painting; keep the standard fallback elsewhere.
    "@supports selector(::-webkit-scrollbar){@media (forced-colors:none){",
    `${selector}{scrollbar-width:auto;scrollbar-color:auto}`,
    `${selector}::-webkit-scrollbar{width:8px;height:8px}`,
    `${selector}::-webkit-scrollbar-track,${selector}::-webkit-scrollbar-corner{background:transparent}`,
    `${selector}::-webkit-scrollbar-thumb{min-height:20px;min-width:20px;border:2px solid transparent;border-radius:var(--qk-radius-pill);background-color:var(--qk-color-border-subtle);background-clip:padding-box}`,
    `${selector}::-webkit-scrollbar-thumb:hover,${selector}::-webkit-scrollbar-thumb:active{background-color:var(--qk-color-border-default)}`,
    `${selector}::-webkit-scrollbar-button{display:none;width:0;height:0}`,
    "}}"
  ].join("");
}

// Portals escape the app's .qk-scrollbars ancestor. Scope the fallback to each
// floating surface, including nested scroll owners supplied by its content.
const panels = ":is(.qk-menu,.qk-select__content,.qk-combobox__content,.qk-popover__content,"
  + ".qk-hover-card__content,.qk-color-picker__content,.qk-color-picker__editor-panel,"
  + ".qk-hierarchy-picker__popup,.qk-dialog__content,.qk-drawer__content,.qk-floating-panel,"
  + ".qk-task-panel,.qk-command-palette,.qk-navigation-menu__panel,.qk-inspector,.qk-emoji-picker__content)";

/** Low specificity preserves controls that intentionally hide their own scrollbars. */
export const nativeScrollbarStaticCss = createNativeScrollbarCss(
  `:where(.qk-scrollbars, .qk-scrollbars *, ${panels}, ${panels} *)`
);
