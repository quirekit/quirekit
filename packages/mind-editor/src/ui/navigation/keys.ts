import type { MindMapEditorCommand, MindMapEditorState } from "@quirekit/mind-map-simple";

/** @param event - Local keyboard input. @returns Whether native text composition owns the key. */
export function mindComposingKey(event: KeyboardEvent) {
  return event.isComposing || event.keyCode === 229;
}

const commands: readonly { key:string; shift?:boolean; alt?:boolean; command:MindMapEditorCommand }[] = [
  { key:"Tab", command:"indent" }, { key:"Tab", shift:true, command:"outdent" },
  { key:"Delete", command:"remove" }, { key:"Backspace", command:"remove" },
  { key:"ArrowUp", shift:true, alt:true, command:"move-up" }, { key:"ArrowDown", shift:true, alt:true, command:"move-down" }
];

/** @param event - Outline key. @param state - Live selection. @returns Shared history, structure or rename intent. */
export function mindOutlineIntent(event: KeyboardEvent,state: MindMapEditorState): MindMapEditorCommand | "rename" | undefined {
  if (mindComposingKey(event) || (event.target as Element | null)?.closest("[data-qk-outline-rename]")) return;
  // Undo must remain available after a delete clears the selection.
  if (event.ctrlKey || event.metaKey) return !event.altKey && event.key.toLowerCase() === "z" ? event.shiftKey ? "redo" : "undo" : undefined;
  if (!state.selectedId || state.selectedCount !== 1) return;
  if (!event.shiftKey && !event.altKey) {
    if (event.key === "F2") return "rename";
    if (event.key === "Enter") return state.selectedIsRoot ? "add-child" : "add-sibling";
  }
  return commands.find(item => item.key === event.key && !!item.shift === event.shiftKey && !!item.alt === event.altKey)?.command;
}
