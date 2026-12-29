import type { MsfeEditor, SourceAnchor, SourceBlockSide } from "@quirekit/msfe-core";
import type { MdEditorLocale } from "../../types";
import { insertMdDate, insertMdText } from "../../commands/portable";
import { observeAdjacentInsertion } from "../../vue/blocks/insertion/adjacent";
import { adjacentInsertionLabels, insertionHint } from "../../vue/blocks/insertion/availability";
import { blockInsertionSource } from "../../vue/blocks/insertion/catalog";
import { createBlockInsertionWriter } from "../../vue/blocks/insertion/writer";
import { mdEditorMessages } from "../../vue/messages";
import { insertionItems, toolbarInsertions } from "../../vue/toolbar/insertion";

/**
 * Keep the toolbar's original inline selection separate from the whole enclosing code block
 * or table. An action can write to either destination, never to a replacement selection.
 * @param editor - Source owner.
 * @param anchor - Original inline anchor retained by the toolbar until dismissal.
 * @returns A short-lived menu session with source-backed commands and localized entries.
 */
export function createMdDesktopInsertion(editor: MsfeEditor, anchor: SourceAnchor | undefined) {
  const boundary = observeAdjacentInsertion(editor,anchor);
  /** @param locale - Product language. @returns Current entries, adjacent actions and their availability explanation. */
  function project(locale: MdEditorLocale) {
    const adjacent = boundary.current;
    const targets = { before: adjacent?.target("before"), after: adjacent?.target("after") };
    const hint = adjacent && !targets.before && !targets.after ? mdEditorMessages[locale].conflict : insertionHint(editor.state, locale);
    const items = insertionItems(editor, locale, toolbarInsertions);
    return { targets, hint, labels: adjacentInsertionLabels(adjacent?.name ?? "", locale), common: items.slice(0, 1), rest: items.slice(1) };
  }
  /**
   * @param side - Explicit boundary beside the original block.
   * @param value - Installed insertion command.
   * @param locale - Language of the generated Markdown.
   * @returns Whether the snippet committed, or the mapped request to hand to a parameter dialog.
   */
  function beside(side: SourceBlockSide, value: string, locale: MdEditorLocale) {
    const target = boundary.current?.target(side);
    if (!target) return false;
    const source = blockInsertionSource(editor, locale, value);
    if (source === null) return { ...target, value };
    const writer = createBlockInsertionWriter({ ...target, value });
    try { return !!writer?.commit(source); } finally { writer?.release(); }
  }
  /** @param kind - Active inline picker. @param value - Unformatted Unicode or ISO calendar day. @returns Whether the source accepted the command. */
  function commit(kind: "date" | "emoji", value: string): boolean {
    const target = anchor?.target();
    return !!target && editor.run(kind === "date" ? insertMdDate(value) : insertMdText(value), target).ok;
  }
  /** The surrounding toolbar owns the inline anchor. Only release the adjacent block here. */
  function release(): void { boundary.release(); }
  return { project, beside, commit, release };
}

/** @returns Today's local calendar date, sampled only on an explicit user action. */
export function mdToday(): string {
  const value = new Date();
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`;
}

/** @param recent - Previous local history. @param value - Newly inserted Unicode value. @returns Most recent successful emoji first. */
export function mdRecentEmoji(recent: readonly string[], value: string): string[] {
  return [value, ...recent.filter(entry => entry !== value)].slice(0, 24);
}
