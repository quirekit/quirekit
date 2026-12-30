import type { MindMapEditorCommand } from "../../types";
import { MIND_MAP_OVERLAY_ATTRIBUTE } from "../overlay/layer";
import type { SimpleInstance } from "../../vendor/types";
import type { MindMapInputBinding } from "../types";
import { navigateMindMap } from "./navigation";
import { bindMindMapIme } from "./ime";
import { isMindMapTextTarget, isMindMapFoldKey } from "./target";
import { bindMindMapTyping } from "./typing";

/**
 * Routes keyboard input only within this surface; upstream global shortcuts are disabled.
 * @param mount - Instance-owned focus and overlay boundary.
 * @param instance - Internal vendor instance.
 * @param execute - Admitted command dispatcher.
 * @param reportError - Event-command error sink.
 * @param readOnly - Whether editing gestures must remain disabled.
 * @param stateChanged - Composition availability notification.
 * @param busy - Pending structure or layout work.
 * @param cancel - Pointer gesture cancellation before keyboard selection.
 * @param cancelName - Discard the active title and any provisional insertion.
 * @param draftChanged - Optional constant-work native input invalidation.
 * @returns Listener ownership and composition state.
 */
export function bindMindMapInput(mount: HTMLElement, instance: SimpleInstance,
  execute: (command: MindMapEditorCommand) => Promise<void>, reportError: (error: unknown) => void,
  readOnly: () => boolean, stateChanged: () => void, busy: () => boolean, cancel: () => void, cancelName: () => Promise<void>, draftChanged?: () => void): MindMapInputBinding {
  // Registered first: a composition must find its topic editor open when the IME lifecycle sees it.
  const typing = bindMindMapTyping(mount, instance, { readOnly, busy,
    fold: () => { void execute("toggle-collapse").catch(reportError); },
  });
  const ime = bindMindMapIme(mount, instance, stateChanged);
  /** @param event - Editing event that must not reach the surrounding editor. */
  function stopBubbling(event: Event): void { event.stopPropagation(); }
  /** Observes native input before the vendor stops bubbling; leaves its default text/undo lifecycle intact. */
  function draftInput(): void { draftChanged?.(); }
  /** @param event - Pointer event whose focus belongs to this surface. */
  function focus(event: PointerEvent): void {
    if (!ime.isComposing() && !(event.target as Element).closest("[contenteditable],input,textarea,button")) mount.focus({ preventScroll: true });
  }
  /** @param event - Keyboard event originating inside the owned surface. */
  function keydown(event: KeyboardEvent): void {
    // Controls in the canvas overlay (caption field, selection toolbar) handle their own keys.
    if ((event.target as Element).closest(`[${MIND_MAP_OVERLAY_ATTRIBUTE}]`)) return;
    if ((event.key === "ContextMenu" || (event.shiftKey && event.key === "F10")) && !ime.isComposing()
      && !isMindMapTextTarget(event.target)) return;
    // The outer document editor must not interpret keys used by its embedded editor.
    // Plain Enter confirms a topic title. Plain Tab commits it before creating a child.
    event.stopPropagation();
    if (ime.handleKey(event)) return;
    if (isMindMapTextTarget(event.target)) {
      const plain = !event.shiftKey && !event.ctrlKey && !event.metaKey && !event.altKey;
      if (plain && event.key === "Escape" && instance.renderer.textEdit.getCurrentEditNode()) {
        event.preventDefault(); void cancelName().catch(reportError);
      } else if (plain && event.key === "Enter") {
        event.preventDefault(); instance.renderer.textEdit.hideEditTextBox(); mount.focus({ preventScroll: true });
      } else if (plain && event.key === "Tab" && !readOnly()) {
        event.preventDefault(); void execute("add-child").catch(reportError);
      }
      return;
    }
    if (busy() && !(event.altKey && event.shiftKey) && (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "Escape"].includes(event.key)
      || ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "a"))) { event.preventDefault(); return; }
    if (navigateMindMap(instance, event, cancel)) return;
    if (readOnly()) return;
    let command: MindMapEditorCommand | undefined;
    if (event.ctrlKey || event.metaKey) {
      if (event.key.toLowerCase() === "z") command = event.shiftKey ? "redo" : "undo";
      if (event.key.toLowerCase() === "y") command = "redo";
    } else if (event.altKey && event.shiftKey) {
      const commands: Record<string, MindMapEditorCommand> = { ArrowUp: "move-up", ArrowDown: "move-down", ArrowLeft: "outdent", ArrowRight: "indent" };
      command = commands[event.key];
    } else if (!event.altKey && event.shiftKey) {
      if (event.key === "Tab") command = "outdent";
      if (event.key === "Enter") command = "add-parent";
    } else if (!event.altKey && !event.shiftKey) {
      const commands: Record<string, MindMapEditorCommand> = {
        Tab: "add-child", Enter: instance.renderer.activeNodeList[0]?.isRoot ? "add-child" : "add-sibling",
        Delete: "remove", Backspace: "remove", F2: "edit-text",
      };
      command = isMindMapFoldKey(event.key) ? "toggle-collapse" : commands[event.key];
    }
    if (command) { event.preventDefault(); void execute(command).catch(reportError); }
  }
  mount.addEventListener("pointerdown", focus);
  mount.addEventListener("keydown", keydown, true);
  if (draftChanged) mount.addEventListener("input", draftInput, true);
  const localEvents = ["input", "beforeinput", "paste", "copy", "cut", "keyup"];
  localEvents.forEach(event => mount.addEventListener(event, stopBubbling));
  return {
    /** @returns Whether this surface owns a pending composition. */
    isComposing: ime.isComposing,
    flush: typing.flush,
    /** Removes instance-owned listeners without changing document content. */
    dispose() {
      mount.removeEventListener("pointerdown", focus);
      mount.removeEventListener("keydown", keydown, true);
      if (draftChanged) mount.removeEventListener("input", draftInput, true);
      typing.dispose(); ime.dispose();
      localEvents.forEach(event => mount.removeEventListener(event, stopBubbling));
    },
  };
}
