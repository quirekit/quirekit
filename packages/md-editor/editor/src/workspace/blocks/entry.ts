import { quireBlockHandleHeight, quireBlockHandleRadius } from "@quirekit/ui/shared";
import type { SourceInsertionControls } from "@quirekit/msfe-core";
import type { MdEditorLocale } from "../../types";
import { projectMdLayerRect } from "../../objects/geometry";
import { blockInsertionItems, blockInsertionSource } from "../../vue/blocks/insertion/catalog";
import { blockInsertionCommand } from "../../vue/blocks/insertion/command";
import { searchBlockInsertions } from "../../vue/blocks/insertion/search";
import type { MdBlockInsertionTarget } from "../../vue/blocks/insertion/types";
import type { MdSlashSession } from "../../vue/slash/types";

/** @param locale - Editor language. @returns Labels for opening and searching the insertion menu. */
export function mdEntryLabels(locale:MdEditorLocale) {
  return locale === "en"
    ? { button:"Insert at empty line", menu:"Insert content", empty:"No matching blocks" }
    : { button:"在空行插入", menu:"插入内容", empty:"没有匹配的内容" };
}

/**
 * @param controls - Current editable empty line.
 * @param layer - Scroll-local overlay origin.
 * @returns A square matching the block handle, plus its client-space menu anchor.
 */
export function mdEmptyEntry(controls: SourceInsertionControls, layer:HTMLElement | null | undefined) {
  const size = quireBlockHandleHeight, edge = size + "px";
  const left = Math.max(4, controls.rect.left - size - 10), top = controls.rect.top + (controls.rect.height - size) / 2;
  const local = projectMdLayerRect(layer ?? undefined,{ left,top,width:0,height:0 });
  return {
    button:{ width:edge,height:edge,minWidth:edge,minHeight:edge,borderRadius:quireBlockHandleRadius + "px" },
    style:{ left:local.left + "px",top:local.top + "px" }, point:{ x:left,y:top + size + 2 },
  };
}

/**
 * @param session - Active native query; selection and revision live on its controls.
 * @param locale - Editor language.
 * @param mentions - Whether a contact picker is installed.
 * @returns Visible matching commands using the same block insertion catalog as the handle.
 */
export function mdSlashItems(session:MdSlashSession,locale:MdEditorLocale,mentions:boolean) {
  return searchBlockInsertions(blockInsertionItems(session.controls.editor,locale,mentions),session.query);
}

/** @param element - Native source element. @returns Tallest visible list before the menu scrolls. */
export function mdSlashCap(element:HTMLElement):number {
  return Math.min(360,(element.ownerDocument.defaultView?.innerHeight ?? 360 / 0.55) * 0.55);
}

/**
 * @param target - Empty line or typed slash query captured before opening the UI.
 * @param locale - Language of an installed snippet.
 * @param value - Selected insertion entry.
 * @returns Whether to dismiss or report a conflict, or an untouched target requiring user input.
 */
export function chooseMdEntry(target:MdBlockInsertionTarget, locale:MdEditorLocale,value:string) {
  const { editor, target:range } = target.controls;
  const source = blockInsertionSource(editor,locale,value);
  if (source === null) return { ...target, value };
  return editor.run(blockInsertionCommand(target,source),range).ok ? "close" : "conflict";
}
