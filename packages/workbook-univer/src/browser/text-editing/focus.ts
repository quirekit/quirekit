import { DOCS_NORMAL_EDITOR_UNIT_ID_KEY as unitId } from "@univerjs/core";
import type { IEditorBridgeService, IEditorService } from "@univerjs/preset-sheets-core";
import type { WorkbookGridOptions } from "../types";

/** @param bridge - Native editor's visibility state.
 * @param editors - Document editor focus service shared by the grid and ribbon.
 * @param options - Grid mount and the host's text controls.
 * @param active - Whether the grid still owns a cell draft.
 * @returns Focus recovery and listener teardown for the lifetime of the mount. */
export function bindGridTextFocus(bridge: IEditorBridgeService, editors: IEditorService, options: WorkbookGridOptions, active: () => boolean) {
  const owner = options.parent.ownerDocument;
  let retained = false;
  let selecting = false;

  /** Restores the existing selection's native input focus. */
  function focus(): void {
    if (!active() || !bridge.isVisible().visible) return;
    // The editor service keeps the sheet editor registered while the toolbar temporarily owns DOM focus.
    if (editors.getFocusId() === unitId) editors.getEditor(unitId)?.focus();
    else editors.focus(unitId);
  }

  /** Releases the native edit from the toolbar when interaction returns to the sheet. @param event - New pointer target. */
  function pointer(event: PointerEvent): void {
    if (!active()) return;
    selecting = event.button === 0 && options.parent.contains(event.target as Node | null);
    if (!options.retainTextOnPointer) return;
    const keep = options.retainTextOnPointer(event);
    if (keep && !bridge.isForceKeepVisible()) { bridge.enableForceKeepVisible(); retained = true; }
    else if (!keep && retained) { bridge.disableForceKeepVisible(); retained = false; }
  }
  owner.addEventListener("pointerdown", pointer, true);

  /** @param event - The grid mount can own focus after using the name box or a toolbar control. */
  function prepareInput(event: KeyboardEvent): void {
    if (event.target !== options.parent || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey
      || event.key.length !== 1 && event.keyCode !== 229 || !options.workbook.isEditable()) return;
    editors.getEditor(unitId)?.docSelectionRenderService.focus();
  }
  options.parent.addEventListener("keydown", prepareInput);

  /** Releases the ribbon's claim without closing a later editor. */
  function release(): void {
    if (retained) bridge.disableForceKeepVisible();
    retained = false;
    selecting = false;
  }

  /** Removes listeners for this mount. */
  function dispose(): void {
    owner.removeEventListener("pointerdown", pointer, true);
    options.parent.removeEventListener("keydown", prepareInput);
  }

  return {
    focus, release, dispose,
    /** @returns Whether the last primary press started inside this grid, outside host controls. */
    get pressedInGrid() { return selecting; }
  };
}
