import { createUniver, LocaleType, mergeLocales } from "@univerjs/presets";
import { HeaderFreezeRenderController, IRenderManagerService, UniverSheetsCorePreset } from "@univerjs/preset-sheets-core";
import sheetZh from "@univerjs/preset-sheets-core/locales/zh-CN";
import sheetEn from "@univerjs/preset-sheets-core/locales/en-US";
import { IUniverInstanceService, LifecycleService, LifecycleStages, UniverInstanceType, type Univer } from "@univerjs/core";
import { UniverFormulaEnginePlugin } from "@univerjs/engine-formula";
import { SheetInterceptorService, UniverSheetsPlugin, type IUniverSheetsConfig } from "@univerjs/sheets";
import { CalculationMode } from "@univerjs/sheets-formula";
import { UniverSheetsConditionalFormattingPlugin } from "@univerjs/sheets-conditional-formatting";
import { UniverSheetsConditionalFormattingUIPlugin } from "@univerjs/sheets-conditional-formatting-ui";
import conditionalZh from "@univerjs/sheets-conditional-formatting-ui/locale/zh-CN";
import conditionalEn from "@univerjs/sheets-conditional-formatting-ui/locale/en-US";
import { filter, take } from "rxjs";
import "@univerjs/preset-sheets-core/lib/index.css";
import { GridSheetInterceptorService } from "./presentation/view/row-interceptors";
import type { WorkbookGridLocale } from "./types";

const locales = { [LocaleType.ZH_CN]: mergeLocales(sheetZh, conditionalZh), [LocaleType.EN_US]: mergeLocales(sheetEn, conditionalEn) };

/** @param locale - Grid interface language. @returns The matching Univer language. */
export function gridLocale(locale: WorkbookGridLocale | undefined): LocaleType {
  return locale === "en" ? LocaleType.EN_US : LocaleType.ZH_CN;
}

/**
 * A freeze gesture must stay disabled until the workbook can commit and save its pane settings.
 * @param univer - Isolated worksheet viewport.
 */
export function disableFreezeHandles(univer: Univer): void {
  const injector = univer.__getInjector();
  const lifecycle = injector.get(LifecycleService);
  const subscription = lifecycle.lifecycle$.pipe(filter(stage => stage >= LifecycleStages.Rendered), take(1)).subscribe(() => {
    const renders = injector.get(IRenderManagerService).getAllRenderersOfType(UniverInstanceType.UNIVER_SHEET);
    for (const render of renders) {
      const controller = render.with(HeaderFreezeRenderController);
      const { interceptor } = controller;
      controller.disposeWithMe(interceptor.intercept(interceptor.getInterceptPoints().FREEZE_PERMISSION_CHECK, {
        priority: 1,
        handler: () => false
      }));
    }
  });
  univer.onDispose(() => subscription.unsubscribe());
}

/**
 * @param parent - Host slot for the sheet canvas and native editor.
 * @param editable - Whether the starting workbook has a writable grid.
 * @param locale - Interface language of this viewport.
 * @returns A Univer browser instance with visual plugins and manual calculation configuration.
 */
export function createGridUniverse(parent: HTMLElement, editable: boolean, locale?: WorkbookGridLocale) {
  const grid = UniverSheetsCorePreset({
    container: parent, header: false, toolbar: false, contextMenu: false, footer: false, formulaBar: false,
    sheets: { enableFillHandle: editable, allowArrowKeyWrapOnSheetBoundary: false, disableForceStringAlert: true, disableForceStringMark: true },
    formula: { initialFormulaComputing: CalculationMode.NO_CALCULATION }
  });
  // Keep the formula editor and parser in the viewport. Only the headless session evaluates formulas.
  const plugins = grid.plugins.map(plugin => {
    if (!Array.isArray(plugin)) return plugin;
    const [component, config] = plugin;
    if (component === UniverFormulaEnginePlugin) return [component, { ...config, notExecuteFormula: true }] as typeof plugin;
    if (component === UniverSheetsPlugin) {
      const { override, ...sheets } = config as Partial<IUniverSheetsConfig>;
      return [component, { ...sheets, override: [
        ...(override ?? []), [SheetInterceptorService, { useClass: GridSheetInterceptorService, deps: [IUniverInstanceService] }]
      ] }] as typeof plugin;
    }
    return plugin;
  });
  return createUniver({
    locale: gridLocale(locale), locales,
    presets: [{ ...grid, plugins: [...plugins, UniverSheetsConditionalFormattingPlugin, UniverSheetsConditionalFormattingUIPlugin] }]
  });
}

/** @param univer - The isolated grid instance whose renderers are retiring. */
export function disposeGridUniverse(univer: Univer): void {
  const manager = univer.__getInjector().get(IRenderManagerService);
  const canvases = new Set<HTMLCanvasElement>();
  for (const { engine, scene } of manager.getAllRenderersOfType(UniverInstanceType.UNIVER_SHEET)) {
    canvases.add(engine.getCanvasElement());
    for (const viewport of scene.getViewports()) {
      const canvas = viewport.canvas?.getCanvasEle();
      if (canvas) canvases.add(canvas);
    }
  }
  try { univer.dispose(); }
  finally {
    // Detaching a canvas preserves its backing pixels until it is collected. Release them before the next grid paints.
    for (const canvas of canvases) {
      canvas.width = 0;
      canvas.height = 0;
    }
  }
}
