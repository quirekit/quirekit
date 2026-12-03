import { BooleanNumber, LifecycleService, LifecycleStages, WrapStrategy, type IDisposable, type Univer } from "@univerjs/core";
import type { FUniver } from "@univerjs/core/facade";
import { SheetExtension, type UniverRenderingContext } from "@univerjs/preset-sheets-core";
import { INTERCEPTOR_POINT, InterceptCellContentPriority, type SheetInterceptorService } from "@univerjs/sheets";
import { filter, take } from "rxjs";
import { fromGridTextStyle, toGridText } from "./cell";

/** Keeps the native worksheet's detached text buffers on the same font fallback as its text measurement. */
class WorksheetTextLanguage extends SheetExtension {
  override uKey = "quirekit-worksheet-text-language";
  override viewportCacheReusable = true;

  /** @returns A layer order before the native font extension. */
  override get zIndex(): number { return 0; }

  /** @param ctx - Native worksheet canvas context used for the current paint pass. */
  override draw(ctx: UniverRenderingContext): void {
    const { canvas } = ctx;
    if (!canvas.isConnected && !canvas.closest("[lang]")) {
      // Make the detached canvas's existing language explicit for the glyph bitmap cache.
      canvas.lang = "";
    }
  }
}

/** @param univer - Isolated workbook renderer. @param api - Native extension registration.
 * @param workbookId - Current sheet unit. @param service - Native cell projection interceptors. */
export function mountGridTextPresentation(univer: Univer, api: FUniver, workbookId: string, service: SheetInterceptorService): void {
  const multiline = service.intercept(INTERCEPTOR_POINT.CELL_CONTENT, {
    displayOnly: true, priority: InterceptCellContentPriority.TABLE_STYLE + 1,
    handler(cell, { unitId, workbook, rawData }, next) {
      const display = next(cell);
      if (unitId !== workbookId || !display || typeof rawData?.v !== "string" || !/[\r\n]/u.test(rawData.v)) return display;
      const style = workbook.getStyles().get(display.s);
      if (style?.stf !== BooleanNumber.TRUE) return display;
      // A native text document preserves explicit line breaks in the ordinary non-wrapping layout.
      const p = display.p ?? toGridText({ kind: "value", value: rawData.v.replace(/\r\n/gu, "\n") }, fromGridTextStyle(style));
      return { ...display, p, s: { ...style, stf: BooleanNumber.FALSE, tb: WrapStrategy.OVERFLOW } };
    }
  });
  const layer = new WorksheetTextLanguage();
  let registration: IDisposable | undefined;
  const lifecycle = univer.__getInjector().get(LifecycleService);
  const subscription = lifecycle.lifecycle$.pipe(filter(stage => stage >= LifecycleStages.Rendered), take(1)).subscribe(() => {
    registration = api.registerSheetMainExtension(workbookId, layer);
    layer.parent?.makeDirty(true);
  });
  univer.onDispose(() => {
    multiline.dispose();
    subscription.unsubscribe();
    registration?.dispose();
    layer.dispose();
  });
}
