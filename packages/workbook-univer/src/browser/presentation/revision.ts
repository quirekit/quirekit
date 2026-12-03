import type { Injector } from "@univerjs/core";
import type { FUniver } from "@univerjs/core/facade";
import type { WorkbookAppearance, WorkbookRevisionEvent, WorkbookSession, WorkbookWorksheetPresentation } from "@quirekit/workbook";
import { readGridSelection, replayGridSelection } from "../selection";
import type { UniverGridWorkbook } from "../types";
import { bindGridConditionalFormats } from "./conditional";
import type { createGridResizeReplay } from "./dimensions/replay";
import { replayGridMerges } from "./merge";
import { applyWorkbookGridViews } from "./view/replay";

/** @param injector - Services owned by this Univer instance. @param api - Native projection commands.
 * @param workbook - Mounted worksheet facade. @param sheets - Initial committed sheet metadata.
 * @param apply - Installs cell inputs and results. @param resize - Replays sizes on the existing grid.
 * @param appearance - Retained source-only worksheet rules. @param matches - Read of published formula matches.
 * @returns A replay function for committed revisions. */
export function createGridRevisionReplay(injector: Injector, api: FUniver, workbook: UniverGridWorkbook, sheets: readonly WorkbookWorksheetPresentation[],
  apply: (event: WorkbookRevisionEvent) => boolean, resize: ReturnType<typeof createGridResizeReplay>, appearance: WorkbookAppearance | undefined,
  matches: WorkbookSession["conditionalPreviewMatches"]) {
  const conditional = bindGridConditionalFormats(injector, workbook.getId(), sheets, appearance, matches);
  /** @param event - Committed workbook state. @param preserveSelection - Whether a cell selection currently owns grid focus.
   * @returns Whether the active selection was restored after a merge revision. */
  return (event: WorkbookRevisionEvent, preserveSelection: boolean): boolean => {
    const { mergeChanges, viewChanges, dimensionChanges } = event.receipt;
    const active = mergeChanges && preserveSelection ? workbook.getActiveSheet() : undefined;
    const selection = active && mergeChanges?.some(change => change.sheetId === active.getSheetId())
      ? readGridSelection(active) : undefined;

    // Split before filling physical cells and clear covered inputs before establishing new geometry.
    if (mergeChanges && !replayGridMerges(api, workbook, mergeChanges, "removed")) throw new Error("无法更新取消合并后的网格。");
    if (!apply(event)) throw new Error("工作表视图更新失败，请重新打开工作簿。");
    if (mergeChanges && !replayGridMerges(api, workbook, mergeChanges, "added")) throw new Error("无法更新合并后的网格。");
    if (selection && active) replayGridSelection(api, workbook.getId(), active, selection);
    if (viewChanges && !applyWorkbookGridViews(api, workbook, viewChanges)) throw new Error("工作表视图设置更新失败，请重新打开工作簿。");
    if (dimensionChanges && !resize(dimensionChanges)) throw new Error("工作表行列尺寸更新失败，请重新打开工作簿。");
    conditional(event);
    return selection !== undefined;
  };
}
