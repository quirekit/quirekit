/** Marks the text input while it only waits for the first character typed on a selected topic. */
export const MIND_MAP_TYPING_ATTRIBUTE = "data-qk-mind-typing";
/** Native text controls that own their keys and clipboard; the waiting topic input is not one of them. */
export const MIND_MAP_TEXT_TARGET = `[contenteditable]:not([${MIND_MAP_TYPING_ATTRIBUTE}]),input,textarea`;

/** @param target - Event origin. @returns Whether a native text control is being edited there. */
export function isMindMapTextTarget(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest(MIND_MAP_TEXT_TARGET) !== null;
}

/** @param key - Key or committed text outside an open title. @returns Whether the slash key requests folding. */
export function isMindMapFoldKey(key: string | null): boolean {
  return key === "/" || key === "、" || key === "／";
}
