import { bindGridFocusOwnership } from "./ownership";
import { DOCS_NORMAL_EDITOR_UNIT_ID_KEY, IContextService, IUniverInstanceService, ThemeService, UniverInstanceType, UpdateDocsAttributeType,
  type DocumentDataModel, type IDocumentBody, type Univer } from "@univerjs/core";
import type { FUniver } from "@univerjs/core/facade";
import { DISABLE_AUTO_FOCUS_KEY, DeviceInputEventType, DocSelectionManagerService, IEditorBridgeService, IEditorService, InsertTextCommand, KeyCode, SetCellEditVisibleOperation, UpdateTextCommand,
  type IEditorBridgeServiceVisibleParam, type IInsertTextCommandParams, type IUpdateTextCommandParams } from "@univerjs/preset-sheets-core";
import { isWorkbookTextBoundary, workbookCellTextLimit, type WorkbookTextStylePatch } from "@quirekit/workbook";
import { fromGridTextStyle, gridTextStyle, gridTextValue } from "../presentation/text/cell";
import type { WorkbookGridOptions, WorkbookGridSelection } from "../types";
import { captureGridTextEdit, continueGridTextEdit, gridDraftInput, gridDraftWrite } from "./commit";
import { bindGridTextFocus } from "./focus";
import { isGridExitKey } from "./navigation";
import type { GridTextEditBasis } from "./types";

const unitId = DOCS_NORMAL_EDITOR_UNIT_ID_KEY;
const selectionKey = { unitId, subUnitId: unitId };

/** @param univer - Native document buffer and selection services. @param api - Grid editor lifecycle. @param options - Canonical write authority and formatting controls.
 * @param active - Current native cell selection. @returns Releases character editing and any retained focus. */
export function bindGridTextEditing(univer: Univer, api: FUniver, options: WorkbookGridOptions, active: () => WorkbookGridSelection | null): () => void {
  const { workbook, onTextEditing, onEdit, onError } = options;
  const injector = univer.__getInjector();
  const bridge = injector.get(IEditorBridgeService);
  const selections = injector.get(DocSelectionManagerService);
  const instances = injector.get(IUniverInstanceService);
  const editors = injector.get(IEditorService);
  const theme = injector.get(ThemeService);
  let basis: GridTextEditBasis | undefined;
  let submitting: GridTextEditBasis | undefined;
  let draftVersion = 0;
  const context = injector.get(IContextService);
  const releaseFocus = bindGridFocusOwnership(options.parent, external => context.setContextValue(DISABLE_AUTO_FOCUS_KEY, external));
  const input = bindGridTextFocus(bridge, editors, options, () => !!basis);
  const { focus } = input;
  let signature = "";

  /** @returns Current cell document buffer, scoped to the built-in editor. */
  function body(): IDocumentBody | undefined { return instances.getUnit<DocumentDataModel>(unitId, UniverInstanceType.UNIVER_DOC)?.getBody() ?? undefined; }

  /** @returns Whether the current buffer would write a value or character style on confirmation. */
  function hasChanges(): boolean {
    if (!basis || !bridge.getEditorDirty()) return false;
    const draft = body();
    return !draft || Boolean(gridDraftWrite(workbook, basis, draft, theme.getColorFromTheme("gray.900"), true));
  }

  /** @returns Whether keyboard and pointer navigation must wait for the host's decision. */
  function guarded(): boolean {
    const alert = basis?.validation?.alert;
    return options.awaitEditConfirmation === true || alert?.level === "stop" && alert.enabled !== false;
  }

  /** @param multiple - Apply the input to the selected cells.
   * @param navigation - Original confirmation key and direction to replay after acceptance.
   * @returns Whether the visible draft reached the workbook without discarding later typing. */
  async function confirm(multiple: boolean, navigation?: IEditorBridgeServiceVisibleParam): Promise<boolean> {
    const edit = basis, native = api.getActiveWorkbook();
    const draft = body();
    if (!edit || !native || !draft || submitting || !bridge.isVisible().visible) return false;
    try {
      const dirty = bridge.getEditorDirty();
      const original = !dirty && multiple && gridTextValue(draft) ? workbook.readCell(edit.cell).input : undefined;
      const commands = dirty ? gridDraftWrite(workbook, edit, draft, theme.getColorFromTheme("gray.900"), true, multiple ? edit.entry : undefined)
        : original ? edit.entry(original) : undefined;
      if (commands?.length) {
        const version = draftVersion;
        submitting = edit;
        const accepted = await onEdit(commands, edit.revision);
        if (basis !== edit) return false;
        if (draftVersion !== version) {
          if (accepted === true && !multiple) basis = continueGridTextEdit(options, active, edit);
          return false;
        }
        // Legacy hosts may accept navigation without a receipt. File capture always requires explicit acceptance.
        if (navigation && !options.awaitEditConfirmation ? accepted === false : !accepted) { focus(); return false; }
      }
    } catch (error) { onError(error); focus(); return false; }
    finally { submitting = undefined; }
    // Only navigation is left. The native cell writer must not submit the same draft a second time.
    if (!navigation) return native.abortEditingAsync();
    bridge.changeEditorDirty(false);
    return api.syncExecuteCommand(SetCellEditVisibleOperation.id, navigation);
  }

  /** @returns The live document selection only when it targets literal characters in this edit. */
  function selected() {
    const source = body();
    if (!basis || !source) return;
    const value = gridTextValue(source);
    const content = gridDraftInput(value, basis);
    const ranges = selections.getTextRanges(selectionKey);
    const active = ranges?.find(range => range.isActive) ?? ranges?.[0];
    if (content?.kind !== "value" || typeof content.value !== "string" || !active) return;
    const start = Math.max(value.length - content.value.length, active.startOffset ?? 0);
    const end = Math.min(value.length, active.endOffset ?? 0);
    if (start >= end || !isWorkbookTextBoundary(value, start) || !isWorkbookTextBoundary(value, end)) return;
    return { source, ranges: ranges!, active, start, end, prefix: value.length - content.value.length };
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
      onTextEditing({ selected: selection, format, apply, insertText, focus, hasChanges,
        ...(guarded() && { commitBeforeNavigation: () => confirm(false) }),
        commitForSave: () => confirm(false), commitToSelection: () => confirm(true) });
    }
  }

  const start = api.addEvent(api.Event.SheetEditStarted, event => {
    const openingText = event.eventType !== DeviceInputEventType.Keyboard || event.keycode === KeyCode.F2;
    basis = captureGridTextEdit(options, { sheetId: event.worksheet.getSheetId(), row: event.row, column: event.column }, openingText, active);
    publish();
  });
  const changing = api.addEvent(api.Event.SheetEditChanging, () => { draftVersion++; publish(); });
  const selection = selections.textSelection$.subscribe(event => { if (event.unitId === unitId) publish(); });
  const beforeEnd = api.addEvent(api.Event.BeforeCommandExecute, event => {
    if (!basis || event.id !== SetCellEditVisibleOperation.id) return;
    const next = event.params as IEditorBridgeServiceVisibleParam;
    if (!next || next.visible) return;
    // A validation dialog can take focus while the writer is still deciding about this exact draft.
    if (submitting === basis) { event.cancel = true; return; }
    if (next.keycode === KeyCode.ESC || !bridge.getEditorDirty()) return;
    // The selection command carries the complete drag destination only at pointer release.
    if (input.pressedInGrid && next.eventType === DeviceInputEventType.PointerDown && options.activeTextEditing?.()?.commitBeforeNavigation) {
      event.cancel = true;
      return;
    }
    // The close operation preserves direction and Shift. Caret movement never sends it.
    if (isGridExitKey(next.keycode) && guarded()) {
      event.cancel = true;
      void confirm(false, next).catch(onError);
      return;
    }
    const draft = body();
    if (!draft) return;
    try {
      const commands = gridDraftWrite(workbook, basis, draft, theme.getColorFromTheme("gray.900"), false);
      if (commands === undefined) return;
      // Defer to the canonical write lane exactly once instead of flattening the draft through the native value command.
      bridge.changeEditorDirty(false);
      if (commands) onEdit(commands, basis.revision);
    } catch (error) { bridge.changeEditorDirty(false); onError(error); }
  });
  const end = api.addEvent(api.Event.SheetEditEnded, clear);

  /** Releases the exact editing surface without changing the canonical selection. */
  function clear(): void {
    input.release();
    basis = undefined;
    signature = "";
    onTextEditing?.(null);
  }
  return () => {
    releaseFocus();
    input.dispose();
    selection.unsubscribe();
    for (const listener of [start, changing, beforeEnd, end]) listener.dispose();
    clear();
  };
}
