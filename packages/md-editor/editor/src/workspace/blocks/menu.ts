import { convertMdBlock } from "../../commands/block";
import { blockInsertionItems, blockInsertionSource } from "../../vue/blocks/insertion/catalog";
import { blockInsertionCommand } from "../../vue/blocks/insertion/command";
import type { MdBlockInsertionTarget } from "../../vue/blocks/insertion/types";
import { insertSourceBlock, moveSourceBlock, removeSourceBlock, sourceBlockSibling, withSourceOperation,
  type MsfeCommand, type SourceBlockControls, type SourceBlockSide } from "@quirekit/msfe-core";
import { blockLabels } from "../../vue/blocks/labels";
import type { MdEditorLocale } from "../../types";

/** @param controls - Exact block under the handle. @param locale - Product language.
 * @returns Available block actions in both touch and keyboard order. */
export function blockActions(controls: SourceBlockControls, locale: MdEditorLocale) {
  const { editor, block } = controls;
  const previous = sourceBlockSibling(editor.state, block, -1), next = sourceBlockSibling(editor.state, block, 1);
  const text = blockLabels(locale);
  return [
    { kind: "command" as const, value: "before", label: text.before, icon: "blockInsertAbove" },
    { kind: "command" as const, value: "after", label: text.after, icon: "blockInsertBelow" },
    { kind: "command" as const, value: "up", label: text.up, icon: "moveUp", disabled: !previous },
    { kind: "command" as const, value: "down", label: text.down, icon: "moveDown", disabled: !next },
    { kind: "command" as const, value: "cut", label: text.cut, icon: "scissors" },
    { kind: "command" as const, value: "copy", label: text.copy, icon: "copy" },
    { kind: "command" as const, value: "duplicate", label: text.duplicate, icon: "files" },
    { kind: "command" as const, value: "delete", label: text.remove, icon: "trash", danger: true },
  ];
}
/** @param controls - Exact block under the handle. @param value - Committed command identity.
 * @returns Revision-guarded source planner when the action is still valid. */
export function blockCommand(controls: SourceBlockControls, value: string): MsfeCommand | undefined {
  const { editor, block } = controls;
  const previous = sourceBlockSibling(editor.state, block, -1), next = sourceBlockSibling(editor.state, block, 1);
  if (value === "up" && previous) return withSourceOperation(moveSourceBlock(controls.block, previous, "before"), { kind: "block.move" });
  else if (value === "down" && next) return withSourceOperation(moveSourceBlock(controls.block, next, "after"), { kind: "block.move" });
  else if (value === "delete") return withSourceOperation(removeSourceBlock(controls.block), { kind: "block.remove" });
  else if (value === "duplicate") return withSourceOperation(insertSourceBlock(controls.block, "after", controls.editor.state.sliceDoc(controls.block.from, controls.block.to)), { kind: "block.duplicate" });
}

/** @param controls - Captured block. @param kind - Conversion selected in the toolbar. @returns Successful transaction. */
export function convertMdBlockFromMenu(controls: SourceBlockControls, kind: string): boolean {
  return controls.run(withSourceOperation(convertMdBlock(controls.block, kind), { kind: "block.convert", facts: { to: kind } }));
}

/**
 * @param target - Explicit adjacent source boundary.
 * @param locale - Menu language.
 * @param mentions - Whether the host supplies contacts.
 * @returns Installation- and permission-aware entries, including tasks requiring parameters.
 */
export function mdBlockInsertionGroups(target: MdBlockInsertionTarget, locale: MdEditorLocale, mentions: boolean) {
  const { editor } = target.controls;
  return blockInsertionItems(editor, locale, mentions).map(group => ({ ...group,
    children: group.children?.map(item => ({ ...item, disabled: !editor.can(blockInsertionCommand(target,
      blockInsertionSource(editor, locale, item.value) ?? "text"), target.controls.target) })),
  }));
}

/**
 * @param controls - Pinned source and original revision.
 * @param locale - Snippet language.
 * @param value - Menu identity.
 * @param side - Explicit insertion boundary for adjacent tasks.
 * @returns Whether to close, start an input task, or surface a localized failure.
 */
export async function applyMdBlockAction(controls: SourceBlockControls, locale: MdEditorLocale, value: string, side?: SourceBlockSide): Promise<"close" | "insert" | "stale" | "failed"> {
  const { editor, target, block } = controls;
  if (editor.revision !== target.revision || editor.scope.disposed || editor.state.readOnly) return "stale";
  let command: MsfeCommand | undefined;
  if (side) {
    const source = blockInsertionSource(editor, locale, value);
    if (source === null) return "insert";
    command = withSourceOperation(insertSourceBlock(block, side, source),
      { kind: "block.insert", facts: {type: value.replace(/^insert-/u, "")} });
  } else if (value === "copy" || value === "cut") {
    try { await navigator.clipboard.writeText(editor.state.sliceDoc(block.from, block.to)); }
    catch { return "failed"; }
    if (value === "copy") return "close";
    if (editor.revision !== target.revision || editor.scope.disposed || editor.state.readOnly) return "stale";
    command = withSourceOperation(removeSourceBlock(block), { kind: "text.cut" });
  } else command = blockCommand(controls, value);
  return command && controls.run(command) ? "close" : "stale";
}

/** Block menu insertion destinations and icons follow document order. */
export const mdInsertionSides = [
  {side:"before",icon:"blockInsertAbove"},
  {side:"after",icon:"blockInsertBelow"}
] as const;

/** @param value - Requested block action. @returns Whether the menu should open an insertion list. */
export function isMdInsertionSide(value: string): value is SourceBlockSide {
  return mdInsertionSides.some(item => item.side === value);
}
