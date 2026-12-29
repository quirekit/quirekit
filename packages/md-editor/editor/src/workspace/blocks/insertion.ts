import { isSafeDestination, type MsfeEditor, type SourceBlockSide } from "@quirekit/msfe-core";
import { mdDestinationSource } from "../../commands/destination";
import { insertMarkdownBlock } from "../../commands/insert";
import { insertMdText } from "../../commands/portable";
import type { MdEditorLocale } from "../../types";
import { observeAdjacentInsertion } from "../../vue/blocks/insertion/adjacent";
import { adjacentInsertionLabels, insertionHint } from "../../vue/blocks/insertion/availability";
import { blockInsertionItems, blockInsertionSource } from "../../vue/blocks/insertion/catalog";
import { searchBlockInsertions } from "../../vue/blocks/insertion/search";
import { createBlockInsertionWriter } from "../../vue/blocks/insertion/writer";
import type { MdBlockInsertionTarget } from "../../vue/blocks/insertion/types";
import { mobileInsertionDirectory } from "../../vue/mobile/catalog";
import { mdEditorMessages } from "../../vue/messages";

/**
 * @param editor - Source owner at activation.
 * @param target - Optional block action captured before the touch directory opens.
 * @returns A mapped insertion session independent of the menu's native rendering and exit animation.
 */
export function createMdInsertionSession(editor: MsfeEditor, target?: MdBlockInsertionTarget) {
  const scope = editor.documentScope;
  let writer = target ? createBlockInsertionWriter({ ...target, value: "" }) : null;
  const anchor = target ? writer?.anchor : editor.captureAnchor(editor.state.selection.main);
  const edges = target ? null : observeAdjacentInsertion(editor,anchor);

  /** @returns Whether this editor still owns the document and permits insertion. */
  function active(): boolean {
    return !editor.scope.disposed && scope === editor.documentScope && !editor.state.readOnly && editor.mode !== "locked";
  }

  /** @param side - Requested sibling edge, or nothing when returning to the source caret. @returns Whether the intent remains valid. */
  function chooseSide(side?: SourceBlockSide): boolean {
    if (target) return false;
    if (!side) { writer?.release(); writer = null; return true; }
    const boundary = edges?.current?.target(side);
    const next = boundary && createBlockInsertionWriter({ ...boundary, value: "" });
    if (!next) return false;
    writer?.release(); writer = next;
    return true;
  }

  /**
   * @param locale - Menu language.
   * @param mentions - Host contact capability.
   * @param side - Requested sibling edge for the retained complete block.
   * @returns Installed actions, block restrictions, and a filter over the same localized aliases.
   */
  function directory(locale: MdEditorLocale, mentions: boolean, side?: SourceBlockSide) {
    const catalog = blockInsertionItems(editor,locale,mentions,!target && !side);
    const adjacent = edges?.current;
    const adjacentReady = !!adjacent?.target("before");
    const labels = adjacentInsertionLabels(adjacent?.name ?? "",locale);
    const hint = target || side ? undefined : adjacent && !adjacentReady ? mdEditorMessages[locale].conflict : insertionHint(editor.state,locale);
    return { actions: mobileInsertionDirectory(catalog), labels, hint, adjacentReady,
      matches: (query: string) => new Set(searchBlockInsertions(catalog,query).map(item => item.key)) };
  }

  /** @param source - Validated payload. @param block - Block syntax at a free caret. @returns Error key or undefined after one transaction. */
  function commit(source: string, block = false) {
    const destination = writer ? writer.anchor.target() : anchor?.target();
    if (!destination || !active()) return "conflict";
    const ok = writer ? writer.commit(source) : editor.run(block ? insertMarkdownBlock(source) : insertMdText(source),destination).ok;
    return ok ? undefined : "rejected";
  }

  /** @param url - Uploaded or entered URL. @param label - Alternative text. @param title - Optional title. @returns Validation or command failure. */
  function image(url: string, label: string, title: string) {
    const address = url.trim();
    if (!address || !isSafeDestination(address,true)) return "invalidUrl";
    const source = mdDestinationSource(true,{url:address,label,title});
    return source ? commit(source) : "rejected";
  }

  /**
   * @param value - One active directory action.
   * @param locale - Snippet language.
   * @param side - Selected edge beside a table or fenced source.
   * @returns A local subpage, committed source result or task retaining the exact mapped destination.
   */
  function activate(value:string,locale:MdEditorLocale,side?:SourceBlockSide) {
    if (value === "date" || value === "emoji" || value === "mention" || value === "image") return {page:value} as const;
    const source = blockInsertionSource(editor,locale,value);
    if (source !== null) return {result:commit(source,true)} as const;
    const selection = writer ? writer.anchor.target() : anchor?.target();
    const boundary = side ? edges?.current?.target(side) : target;
    if (!selection || !active() || side && !boundary) return {result:"conflict"} as const;
    return {selection,boundary} as const;
  }
  /** Discard drafts without creating any Markdown placeholders. */
  function release():void {
    writer?.release(); writer = null;
    if (!target) anchor?.release();
    edges?.release();
  }
  return {scope,anchor,active,chooseSide,directory,commit,image,activate,release};
}
