import { DOCS_NORMAL_EDITOR_UNIT_ID_KEY, IUniverInstanceService, ThemeService, UniverInstanceType, UpdateDocsAttributeType,
  type DocumentDataModel, type IDocumentBody, type Univer } from "@univerjs/core";
import type { FUniver } from "@univerjs/core/facade";
import { DeviceInputEventType, DocSelectionManagerService, IEditorBridgeService, IEditorService, InsertTextCommand, KeyCode, UpdateTextCommand,
  type IInsertTextCommandParams, type IUpdateTextCommandParams } from "@univerjs/preset-sheets-core";
import { formatWorkbookProgressEntry, isWorkbookTextBoundary, isWorkbookTextValidationType, parseWorkbookValidationEntry, sameWorkbookCell,
  workbookCellTextLimit, workbookStructuredTableHeaderAt, workbookValidationDefinitionAt, type WorkbookTextStylePatch } from "@quirekit/workbook";
import { fromGridText, fromGridTextStyle, gridTextStyle, gridTextValue } from "../presentation/text/cell";
import { sourceGridCell } from "../row-view/coordinates";
import type { WorkbookGridOptions } from "../types";
import type { GridTextEditBasis } from "./types";

const unitId = DOCS_NORMAL_EDITOR_UNIT_ID_KEY;
const selectionKey = { unitId, subUnitId: unitId };

/** @param univer - Native document buffer and selection services. @param api - Grid editor lifecycle. @param options - Canonical write authority and formatting controls.
 * @returns Releases character editing and any retained focus. */
export function bindGridTextEditing(univer: Univer, api: FUniver, options: WorkbookGridOptions): () => void {
  const { workbook, onTextEditing, onEdit, onError } = options;
  const injector = univer.__getInjector();
  const bridge = injector.get(IEditorBridgeService);
  const selections = injector.get(DocSelectionManagerService);
  const instances = injector.get(IUniverInstanceService);
  const editors = injector.get(IEditorService);
  const theme = injector.get(ThemeService);
  const owner = options.parent.ownerDocument;
  let basis: GridTextEditBasis | undefined;
  let retained = false;
  let signature = "";

  /** @returns Current cell document buffer, scoped to the built-in editor. */
  function body(): IDocumentBody | undefined { return instances.getUnit<DocumentDataModel>(unitId, UniverInstanceType.UNIVER_DOC)?.getBody() ?? undefined; }

  /** @param value - Current editing text. @returns Plain authored type, preserving any real apostrophe in opened text. */
  function input(value: string) {
    return parseWorkbookValidationEntry(value, basis?.validation, basis?.text?.value, basis?.textFormat ? "@" : undefined);
  }

  /** @returns The live document selection only when it targets literal characters in this edit. */
  function selected() {
    const source = body();
    if (!basis || !source) return;
    const value = gridTextValue(source);
    const content = input(value);
    const ranges = selections.getTextRanges(selectionKey);
    const active = ranges?.find(range => range.isActive) ?? ranges?.[0];
    if (content?.kind !== "value" || typeof content.value !== "string" || !active) return;
    const start = Math.max(value.length - content.value.length, active.startOffset ?? 0);
    const end = Math.min(value.length, active.endOffset ?? 0);
    if (start >= end || !isWorkbookTextBoundary(value, start) || !isWorkbookTextBoundary(value, end)) return;
    return { source, ranges: ranges!, active, start, end, prefix: value.length - content.value.length };
  }

  /** Restores the existing selection's native input focus. */
  function focus(): void {
    if (!basis || !bridge.isVisible().visible) return;
    // The editor service keeps the sheet editor registered while the toolbar temporarily owns DOM focus.
    if (editors.getFocusId() === unitId) editors.getEditor(unitId)?.focus();
    else editors.focus(unitId);
  }

  /** @param patch - Exact character attributes. @returns Whether native draft formatting succeeded. */
  function apply(patch: WorkbookTextStylePatch): boolean {
    if (!basis || basis.revision !== workbook.revision || !workbook.isEditable()) return false;
    const target = selected();
    if (!target) return false;
    const { start, end, active, ranges } = target;
    const style = gridTextStyle(patch);
    if (patch.color === null) style.cl = { rgb: basis.font.color ?? null };
    instances.setCurrentUnitForType(unitId);
    return api.syncExecuteCommand<IUpdateTextCommandParams>(UpdateTextCommand.id, {
      unitId, coverType: UpdateDocsAttributeType.COVER, textRanges: [...ranges],
      range: { ...active, startOffset: start, endOffset: end },
      updateBody: { dataStream: "", textRuns: [{ st: 0, ed: end - start, ts: style }] }
    });
  }

  /** @param text - Text chosen by the workbook ribbon. @returns Whether the live document buffer was updated. */
  function insertText(text: string): boolean {
    if (!basis || !bridge.isVisible().visible || basis.revision !== workbook.revision || !workbook.isEditable()
      || options.canEditCell?.(basis.cell) === false) return false;
    const source = body();
    const ranges = selections.getTextRanges(selectionKey);
    const active = ranges?.find(range => range.isActive) ?? ranges?.[0];
    if (!source || active?.startOffset == null || active.endOffset == null) return false;
    const value = gridTextValue(source);
    const start = Math.min(active.startOffset, value.length), end = Math.min(active.endOffset, value.length);
    if (value.length - (end - start) + text.length > workbookCellTextLimit
      || !isWorkbookTextBoundary(value, start) || !isWorkbookTextBoundary(value, end)) return false;
    // Keep the replacement and caret within the native editor's draft. The normal cell confirmation owns publication.
    const offset = start === end ? Math.max(0, start - 1) : start;
    const style = source.textRuns?.find(({ st, ed }) => st <= offset && ed > offset)?.ts;
    const caret = start + text.length;
    const accepted = api.syncExecuteCommand<IInsertTextCommandParams>(InsertTextCommand.id, {
      unitId, range: { ...active, startOffset: start, endOffset: end, collapsed: start === end },
      body: { dataStream: text, ...(style && { textRuns: [{ st: 0, ed: text.length, ts: style }] }) },
      textRanges: [{ startOffset: caret, endOffset: caret, collapsed: true }]
    });
    if (accepted) bridge.changeEditorDirty(true);
    return accepted;
  }

  /** Notifies the toolbar only when availability, selected offsets or effective font changes. */
  function publish(): void {
    if (!basis || !onTextEditing) return;
    const target = selected();
    const selection = target ? { start: target.start - target.prefix, end: target.end - target.prefix } : null;
    const style = target?.source.textRuns?.find(({ st, ed }) => st <= target.start && ed > target.start)?.ts;
    const format = style ? { ...basis.font, ...fromGridTextStyle(style) } : basis.font;
    const key = JSON.stringify([selection, format]);
    if (signature !== key) {
      signature = key;
      onTextEditing({ selected: selection, format, apply, insertText, focus });
    }
  }

  /** Releases the native edit from the toolbar when interaction returns to the sheet. @param event - New pointer target. */
  function pointer(event: PointerEvent): void {
    if (!basis || !options.retainTextOnPointer) return;
    const keep = options.retainTextOnPointer(event);
    if (keep && !bridge.isForceKeepVisible()) { bridge.enableForceKeepVisible(); retained = true; }
    else if (!keep && retained) { bridge.disableForceKeepVisible(); retained = false; }
  }
  owner.addEventListener("pointerdown", pointer, true);

  const start = api.addEvent(api.Event.SheetEditStarted, event => {
    const cell = sourceGridCell(options, { sheetId: event.worksheet.getSheetId(), row: event.row, column: event.column });
    const current = workbook.readCell(cell).input;
    const openingText = event.eventType !== DeviceInputEventType.Keyboard || event.keycode === KeyCode.F2;
    const text = openingText && current?.kind === "value" && typeof current.value === "string" ? { ...current, value: current.value } : undefined;
    const font = workbook.readFormat(cell);
    const header = workbookStructuredTableHeaderAt(workbook, cell);
    basis = { cell, text, validation: header ? undefined : workbookValidationDefinitionAt(workbook, cell)?.type, revision: workbook.revision, font,
      textFormat: header || font.numberFormat === "@" && (!openingText || current?.kind !== "formula") };
    publish();
  });
  const changing = api.addEvent(api.Event.SheetEditChanging, publish);
  const selection = selections.textSelection$.subscribe(event => { if (event.unitId === unitId) publish(); });
  const beforeEnd = api.addEvent(api.Event.BeforeSheetEditEnd, event => {
    const draft = event.value.getData().body;
    if (!event.isConfirm || !draft || !basis || !bridge.getEditorDirty()) return;
    try {
      const text = gridTextValue(draft);
      const plain = input(text);
      const next = plain?.kind === "value" && typeof plain.value === "string"
        ? fromGridText(draft, basis.font, basis.text, text.length - plain.value.length, theme.getColorFromTheme("gray.900")) : plain;
      const literalPrefix = basis.text && /^['=]/u.test(basis.text.value) && text[0] === basis.text.value[0];
      const leadingZero = next?.kind === "value" && typeof next.value === "string" && /^[+-]?0\d/u.test(next.value);
      const progress = basis.validation === "progress";
      if (!progress && !basis.textFormat && !isWorkbookTextValidationType(basis.validation) && !basis.text?.textRuns
        && !(next?.kind === "value" && next.textRuns) && !literalPrefix && !leadingZero) return;
      // Defer to the canonical write lane exactly once instead of flattening the draft through the native value command.
      bridge.changeEditorDirty(false);
      const current = workbook.readCell(basis.cell).input;
      if (sameWorkbookCell(current, next) || (progress && current?.kind === "value" && typeof current.value === "number"
        && `${text.replace(/%$/u, "")}%` === formatWorkbookProgressEntry(current.value))) return;
      const { row, column, sheetId } = basis.cell;
      const target = { sheetId, startRow: row, endRow: row, startColumn: column, endColumn: column };
      onEdit([{ name: "setCells", target, params: { cells: [[next]], expandTable: true } }], basis.revision);
    } catch (error) { bridge.changeEditorDirty(false); onError(error); }
  });
  const end = api.addEvent(api.Event.SheetEditEnded, clear);

  /** Releases the exact editing surface without changing the canonical selection. */
  function clear(): void {
    if (retained) bridge.disableForceKeepVisible();
    retained = false;
    basis = undefined;
    signature = "";
    onTextEditing?.(null);
  }
  return () => {
    owner.removeEventListener("pointerdown", pointer, true);
    selection.unsubscribe();
    for (const listener of [start, changing, beforeEnd, end]) listener.dispose();
    clear();
  };
}
