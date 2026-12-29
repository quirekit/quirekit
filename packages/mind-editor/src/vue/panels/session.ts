import { nextTick, shallowRef } from "vue";
import type { MindMapEditorState } from "@quirekit/mind-map-simple";
import { mindPanelTarget } from "../../ui/details/panels";
import type { MindPanelTarget } from "../../ui/details/types";

/** @param state - Small command state. @param returnFocus - Focus after the lazy panel unmounts. @returns The current workspace panel. */
export function useMindEditorPanels(state: MindMapEditorState, returnFocus: () => void) {
  const active = shallowRef<MindPanelTarget | null>(null);
  /** Closes the current panel before returning keyboard ownership to the canvas. */
  function close(): void { active.value = null; void nextTick(() => { if (!active.value) returnFocus(); }); }
  /** @param value - A panel or explicit field intent. @param force - Open instead of toggling. @returns Whether the intent belongs to this controller. */
  function open(value: string, force = false): boolean {
    const next = mindPanelTarget(state, active.value?.name ?? null, value, force);
    if (next === null) close();
    else if (next) active.value = next;
    return next !== undefined;
  }
  return { active, close, open };
}
