import { BooleanNumber, DependentOn, IUniverInstanceService, Plugin, UniverInstanceType, type Injector, type Workbook } from "@univerjs/core";
import { FormulaDataModel, LexerTreeBuilder, UniverFormulaEnginePlugin, type IUnitRowData } from "@univerjs/engine-formula";

/** Collects the private workbook's sparse row visibility for each native solve. */
export class UniverWorkbookFormulaDataModel extends FormulaDataModel {
  private readonly filters = new Map<string, (sheetId: string) => ReadonlySet<number> | undefined>();

  /** @param instances - Isolated native workbooks, including referenced files. @param lexer - Native formula parser. */
  constructor(private readonly instances: IUniverInstanceService, lexer: LexerTreeBuilder) {
    super(instances, lexer);
  }

  /** @param unitId - Workbook that owns the filter. @param rows - Committed row mask by worksheet. */
  bindRowFilters(unitId: string, rows: (sheetId: string) => ReadonlySet<number> | undefined): void {
    this.filters.set(unitId, rows);
  }

  /** @returns Detached native row flags with the same hidden and filtered distinction as the live workbook. */
  override getHiddenRowsFiltered(): IUnitRowData {
    const visibility: IUnitRowData = Object.create(null);
    for (const workbook of this.instances.getAllUnitsForType<Workbook>(UniverInstanceType.UNIVER_SHEET)) {
      const unitId = workbook.getUnitId();
      const filter = this.filters.get(unitId);
      const sheets: Record<string, Record<number, { hd: BooleanNumber; filtered?: true }>> = Object.create(null);
      visibility[unitId] = sheets;
      for (const sheet of workbook.getSheets()) {
        const id = sheet.getSheetId();
        const count = sheet.getRowCount();
        const hidden: typeof sheets[string] = sheets[id] = Object.create(null);
        // The row manager holds manual and outline hiding. Only explicit rows need inspection.
        for (const [key, properties] of Object.entries(sheet.getRowManager().getRowData())) {
          const row = Number(key);
          if (properties?.hd === BooleanNumber.TRUE && row >= 0 && row < count) hidden[row] = { hd: BooleanNumber.TRUE };
        }
        // SUBTOTAL always skips filtered rows, including those also hidden in the row layout.
        for (const row of filter?.(id) ?? []) {
          if (row >= 0 && row < count) hidden[row] = { hd: BooleanNumber.TRUE, filtered: true };
        }
      }
    }
    return visibility;
  }
}

/** Supplies sparse visibility through the native formula data model token in headless workbooks. */
export class UniverWorkbookFormulaRowsPlugin extends Plugin {
  static override pluginName = "QUIREKIT_WORKBOOK_FORMULA_ROWS";

  /** @param _injector - Services for the same calculation and its source workbook units. */
  constructor(protected readonly _injector: Injector) { super(); }

  /** Registers one model instance before native formula controllers acquire it. */
  override onStarting(): void {
    const injector = this._injector;
    injector.add([UniverWorkbookFormulaDataModel, {
      useFactory: () => new UniverWorkbookFormulaDataModel(injector.get(IUniverInstanceService), injector.get(LexerTreeBuilder))
    }]);
    injector.replace([FormulaDataModel, { useExisting: UniverWorkbookFormulaDataModel }]);
  }
}

DependentOn(UniverFormulaEnginePlugin)(UniverWorkbookFormulaRowsPlugin);
