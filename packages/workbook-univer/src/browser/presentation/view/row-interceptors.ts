import { toDisposable, type IComposeInterceptors, type IDisposable, type IInterceptor, type InterceptorEffectEnum } from "@univerjs/core";
import { INTERCEPTOR_POINT, SheetInterceptorService } from "@univerjs/sheets";
import type { WorkbookRowProjection } from "@quirekit/workbook";

type GridCellReadContext = Parameters<(typeof INTERCEPTOR_POINT.CELL_CONTENT)["handler"]>[1];

/** Applies personal coordinates before native cell reads and skips empty filter handlers for untouched rows. */
export class GridSheetInterceptorService extends SheetInterceptorService {
  private readonly rowInterceptors = new Set<IDisposable>();
  private readRowProjection?: ((sheetId: string) => WorkbookRowProjection | undefined) | undefined;

  /** @param read - Installed row view for this grid, bound after the Sheets plugins register. */
  bindRowProjection(read?: (sheetId: string) => WorkbookRowProjection | undefined): void {
    this.readRowProjection = read;
  }

  /** @param name - Native interceptor point. @param interceptor - Its registered provider.
   * @returns Registration that invalidates the native handler on disposal. */
  override intercept<T extends IInterceptor<any, any>>(name: T, interceptor: T): IDisposable {
    const registered = super.intercept(name, interceptor);
    if (name !== INTERCEPTOR_POINT.ROW_FILTERED) return registered;
    this.rowInterceptors.add(registered);
    return toDisposable(() => {
      if (this.rowInterceptors.delete(registered)) registered.dispose();
    });
  }

  /** @param name - Native interceptor point. @param effect - Optional style or value mask.
   * @param key - Optional native cache identity. @param filter - Optional selection of providers.
   * @returns The normal composed handler, or the identity for unfiltered row geometry. */
  override fetchThroughInterceptors<T, C>(name: IInterceptor<T, C>, effect?: InterceptorEffectEnum, key?: string,
    filter?: (interceptor: IInterceptor<any, any>) => boolean): ReturnType<IComposeInterceptors<T, C>> {
    if (Object.is(name, INTERCEPTOR_POINT.ROW_FILTERED) && this.rowInterceptors.size === 0
      && effect === undefined && key === undefined && filter === undefined) return value => value;
    const read = super.fetchThroughInterceptors(name, effect, key, filter);
    if (!Object.is(name, INTERCEPTOR_POINT.CELL_CONTENT) || !this.readRowProjection) return read;
    return (value, context) => {
      const native = context as GridCellReadContext;
      const projected = this.readRowProjection?.(native.subUnitId);
      if (!projected) return read(value, context);
      const { row } = projected.source({ sheetId: native.subUnitId, row: native.row, column: native.col });
      if (row === native.row) return read(value, context);
      // Styles, rich text and mounted cell hints must read the very same source as the displayed input.
      const rawData = native.worksheet.getCellRaw(row, native.col);
      const cell = read(rawData as T, { ...native, row, rawData } as C);
      // A null result makes the renderer reuse the raw display slot, including the previous record's text.
      return cell == null && value != null ? {} as T : cell;
    };
  }

  /** Releases the browser grid's row registrations along with its native worksheets. */
  override dispose(): void {
    this.rowInterceptors.clear();
    super.dispose();
  }
}
