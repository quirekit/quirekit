import type { QuireKitMenuEntry } from "@quirekit/ui";
import type { MindMapEditorState } from "@quirekit/mind-map-simple";
import type { MindEditorTopicAction } from "./types";
import type { MindEditorTranslate } from "../locale/types";
import { mindEditorContextItems } from "./structure";
import { platformShortcuts } from "./shortcuts";

/**
 * @param state - Current selection.
 * @param ready - Whether the controller can handle commands.
 * @param t - Workspace translator.
 * @param actions - Optional read-only host actions.
 * @returns Platform-specific topic menu with host actions before deletion.
 */
export function mindWorkspaceContext(state: MindMapEditorState, ready: boolean, t: MindEditorTranslate, actions: readonly MindEditorTopicAction[] = []) {
  const base = mindEditorContextItems(state, ready, t);
  if (!actions.length) return platformShortcuts(base);
  // Host commands only read the selected topic, so read-only maps keep them.
  const host: QuireKitMenuEntry[] = [{ value: "context-host", kind: "separator", label: "" }, ...actions.map(action => ({
    value: `host:${action.id}`, label: action.label, ...(action.icon ? { icon: action.icon } : {}), disabled: !ready || state.selectedCount !== 1 || !state.selectedId,
  }))];
  const at = base.findIndex(item => item.value === "context-delete");
  return platformShortcuts(at < 0 ? [...base, ...host] : [...base.slice(0, at), ...host, ...base.slice(at)]);
}

/** @param state - Canvas position and scale. @returns A stable dot density across powers of two. */
export function mindCanvasGrid(state: MindMapEditorState) {
  const step = 24 * state.scale * 2 ** Math.ceil(Math.log2(1 / state.scale));
  return { backgroundSize: `${step}px ${step}px`, backgroundPosition: `${state.x}px ${state.y}px` };
}

/**
 * @param editor - Mounted map, unavailable while the canvas initializes.
 * @param blocked - A pending operation owns input.
 * @param event - Context request captured before the drawing consumes its bubbling phase.
 */
export function prepareMindWorkspaceContext(editor: Pick<import("@quirekit/mind-map-simple").MindMapEditor,"prepareContextMenu"> | undefined | null,
  blocked: boolean, event: Pick<MouseEvent, "target"|"clientX"|"clientY"|"preventDefault"|"stopPropagation">): void {
  if (blocked || !editor?.prepareContextMenu(event.target)) { event.stopPropagation(); return; }
  const target = event.target as Element, region = target.closest(".qk-mind-editor__context");
  // Select the hit topic first, then forward the request at the shared menu boundary.
  // The editor consumes bubbling context events on the original drawing nodes.
  if (region && target !== region) {
    event.preventDefault(); event.stopPropagation();
    region.dispatchEvent(new MouseEvent("contextmenu", { bubbles:true, cancelable:true,
      button:2, clientX:event.clientX, clientY:event.clientY }));
  }
}
