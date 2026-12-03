import type { Univer } from "@univerjs/core";
import { CURSOR_TYPE, IRenderManagerService } from "@univerjs/preset-sheets-core";

/** @param univer - Mounted worksheet renderer. @param workbookId - Native workbook projection.
 * @returns Releases the cursor binding when that projection is disposed. */
export function bindGridCellCursor(univer: Univer, workbookId: string): (() => void) | undefined {
  const render = univer.__getInjector().get(IRenderManagerService).getRenderUnitById(workbookId);
  if (!render?.mainComponent) return;
  const { scene, mainComponent } = render;

  /** @param cursor - Fallback for the current sheet component. */
  function useDefault(cursor: CURSOR_TYPE): void {
    const current = scene.getCursor();
    scene.setDefaultCursor(cursor);
    // A control in the same pointer dispatch may already own the cursor, such as an in-cell checkbox.
    if (current !== CURSOR_TYPE.DEFAULT && current !== CURSOR_TYPE.AUTO && current !== CURSOR_TYPE.CELL) {
      scene.setCursor(current);
    }
  }

  const enter = mainComponent.onPointerEnter$.subscribeEvent(() => useDefault(CURSOR_TYPE.CELL));
  const leave = mainComponent.onPointerLeave$.subscribeEvent(() => useDefault(CURSOR_TYPE.DEFAULT));
  return () => {
    enter.unsubscribe();
    leave.unsubscribe();
  };
}
