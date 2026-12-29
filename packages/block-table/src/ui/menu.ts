import type { Editor, QuireClipboardPasteResult } from "@quirekit/core";
import { bindBlockTableContext } from "../chrome/context";
import { setBlockTableHeading } from "../styles/commands";
import { sameBlockTableRange } from "./actions";
import { executeBlockTableTool } from "./tools";
import type { BlockTableContext, BlockTableMenuState, BlockTableTarget } from "./types";

/**
 * @param editor - Session receiving commands and paste outcomes.
 * @param changed - Native renderer for one immutable menu snapshot.
 * @returns Range owner and listener cleanup independent of the rendering framework.
 */
export function createBlockTableMenu(editor: Editor, changed: (state: BlockTableMenuState) => void) {
  let current: BlockTableContext | undefined;
  let headingDoc: BlockTableTarget["doc"] | undefined;
  let generation = 0, message = "";

  /** Publishes changes only to the original selection, even when a detached popup finishes an event later. */
  function publish(): void {
    if (!current) return;
    const {target,model} = current;
    changed({...current, generation, message,
      heading(key,value) {
        if (!target || current?.target !== target) return;
        if (setBlockTableHeading(editor,target,key,value)) headingDoc = editor.state.doc;
      },
      execute(value) {
        if (!target || current?.target !== target) return;
        if (!executeBlockTableTool(editor,target,value,model)) feedback("表格已变化，请重新选择");
        else { feedback(""); editor.commands.focus(); }
      }
    });
  }

  /** @param text - Localized at render time so changing the host language preserves feedback. */
  function feedback(text: string): void {
    if (message !== text) { message = text; publish(); }
  }

  /** @param result - Read only the final transaction metadata. The clipboard pipeline alone owns dispatch. */
  function pasteResult(result: QuireClipboardPasteResult): void {
    const detail = result.transaction.getMeta("quirekit:word-table-paste");
    if (result.status !== "rejected" || detail?.status !== "rejected") return;
    feedback(detail.reason === "incompatible-merge" ? "粘贴内容与合并单元格结构不兼容，原内容已保留。"
      : "粘贴的表格结构暂不支持，原内容已保留。");
  }

  /** @param next - Paired layout and captured semantic target from the existing projection observer. */
  function project(next: BlockTableContext): void {
    const old = current?.target, target = next.target;
    if (old !== target) {
      // The geometry observer runs after the command. Only the exact replacement document
      // may retain this popup, so another edit in the same frame still revokes the old controls.
      if (!(old && target && next.selectionOwned && target.doc === headingDoc && sameBlockTableRange(old,target))) generation++;
      headingDoc = undefined;
      message = "";
    }
    current = next;
    publish();
  }

  editor.on("clipboardPasteResult",pasteResult);
  return {project,dispose() { current = undefined; editor.off("clipboardPasteResult",pasteResult); }};
}

/**
 * @param editor - Active editor.
 * @param viewport - Measured scroll owner.
 * @param changed - Native renderer.
 * @returns Detach both projections and feedback when the host changes.
 */
export function bindBlockTableMenu(editor: Editor, viewport: HTMLElement, changed: (state: BlockTableMenuState) => void) {
  const menu = createBlockTableMenu(editor,changed);
  const release = bindBlockTableContext(editor,viewport,menu.project);
  return () => { release(); menu.dispose(); };
}

/**
 * @param state - Paired measurement and immutable selection.
 * @param compact - On phones, a tall table can fill the entire viewport.
 * @returns A client-space anchor that follows selected rows without blocking the next document object.
 */
export function blockTableMenuAnchor(state: BlockTableContext, compact: boolean) {
  const fragment = state.model?.fragments[0];
  if (!fragment || !state.target) return null;
  const {tableRect:table,rows} = fragment;
  const {startRow,rowSpan} = state.target.rect;
  const top = compact ? rows[startRow]?.rect.top ?? table.top : table.top;
  const bottom = compact ? rows[startRow+rowSpan-1]?.rect.bottom ?? table.bottom : table.bottom;
  return {x:table.left,y:top,rects:[{x:table.left,y:top,width:table.right-table.left,height:bottom-top}]};
}
