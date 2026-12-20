import { DeviceInputEventType } from "@univerjs/preset-sheets-core";
import { SetSelectionsOperation, SetWorksheetRowAutoHeightMutation } from "@univerjs/sheets";
import { workbookRangeContains } from "@quirekit/workbook";
import { bindGridAxisMoves } from "../axis-move";
import { interceptGridCommands } from "../commands";
import { bindGridFill } from "../fill/bind";
import { sourceGridCell } from "../row-view/coordinates";
import { readGridSelection, replayGridSelection } from "../selection";
import { bindDraftNavigation } from "../text-editing/navigation";
import { bindGridTextEditing } from "../text-editing/bind";
import type { bindGridMountPresentation } from "./presentation";
import type { GridMountContext } from "./types";

/** @param context - Grid state used to authorize user input. @param presentation - Native selection and overlay services.
 * @param notify - Publishes a changed selection. @returns Input bindings and their ordered release handles. */
export function bindGridMountInput({ univer, univerAPI, options, state }: GridMountContext,
  { workbook, isTextEditing, autoRows, overlays, outline, anchor }:
    Pick<ReturnType<typeof bindGridMountPresentation>, "workbook" | "isTextEditing" | "autoRows" | "overlays" | "outline" | "anchor">,
  notify: () => void) {
  const { workbook: session } = options;
  /** @returns Active grid selection outside drawing mode, retaining heading semantics. */
  const activeSelection = () => state.ready && !state.drawings?.selected ? readGridSelection(workbook.getActiveSheet()) : null;
  const edits = interceptGridCommands(univerAPI, options, activeSelection, () => state.replaying, isTextEditing);
  univer.onDispose(bindGridFill(univerAPI, options, activeSelection,
    () => state.ready && !state.destroyed && !state.replaying && !state.drawings?.selected && !isTextEditing() && !options.cellSelectionTool?.isActive(),
    (original, target) => {
      const current = activeSelection();
      if (!current || !workbookRangeContains(current.range, original.range) || !workbookRangeContains(original.range, current.range)) return false;
      replayGridSelection(univerAPI, workbook.getId(), workbook.getActiveSheet(), { range: target, cell: original.cell });
      notify();
      return true;
    }));
  const releaseAxisMoves = bindGridAxisMoves(univerAPI, workbook, options, () => state.ready && !state.destroyed && !state.replaying && !state.drawings?.selected && !isTextEditing());
  const releaseTextEditing = bindGridTextEditing(univer, univerAPI, options, activeSelection);
  const navigation = bindDraftNavigation(univerAPI, options, state, activeSelection);
  const selected = workbook.onSelectionChange(notify);
  const command = univerAPI.addEvent(univerAPI.Event.CommandExecuted, event => {
    autoRows?.invalidate(event);
    if (event.id === SetSelectionsOperation.id || event.id === "sheet.operation.set-worksheet-active") notify();
    if (event.id === "sheet.operation.set-worksheet-active") {
      autoRows?.schedule();
      overlays?.schedule();
    }
    if (event.id === SetWorksheetRowAutoHeightMutation.id) {
      outline?.schedule();
      anchor?.schedule();
      overlays?.schedule();
    }
  });
  const preventReadOnly = univerAPI.addEvent(univerAPI.Event.BeforeSheetEditStart, event => {
    const address = sourceGridCell(options, { sheetId: event.worksheet.getSheetId(), row: event.row, column: event.column });
    if (!state.ready || !session.isEditable() || state.drawings?.selected
      || event.eventType === DeviceInputEventType.Dblclick && !options.cellSelectionTool?.isActive() && options.onCellDoubleClick?.(address)
      || options.canEditCell?.(address) === false) {
      event.cancel = true;
      return;
    }
    const { input, spill } = session.readCell(address);
    if (input?.kind === "image" || spill && input?.kind !== "formula") event.cancel = true;
  });

  return { activeSelection, nativeListeners: [edits, selected, command, preventReadOnly, navigation], releaseAxisMoves, releaseTextEditing };
}
