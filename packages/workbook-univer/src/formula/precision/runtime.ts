import { DependentOn, Plugin, type Injector } from "@univerjs/core";
import { ArrayValueObject, BaseReferenceObject, FormulaRuntimeService, IFormulaRuntimeService, NumberValueObject, UniverFormulaEnginePlugin,
  type FunctionVariantType } from "@univerjs/engine-formula";
import type { WorkbookAddress } from "@quirekit/workbook";

/** Applies the output cell's numeric format before native dependencies read the result. */
class UniverDisplayPrecisionRuntime extends FormulaRuntimeService {
  /** Workbook whose display precision participates in calculation. */
  unitId?: string;
  /** @param value - Native numeric result. @param address - Destination in the projected workbook. @returns The rounded value. */
  round?: (value: number, address: WorkbookAddress) => number;

  /** @param result - Native result before it is published to dependencies and spill cells. */
  override setRuntimeData(result: FunctionVariantType): void {
    const round = this.round;
    if (!round || this.currentUnitId !== this.unitId) return super.setRuntimeData(result);
    const { currentSubUnitId: sheetId, currentRow: row, currentColumn: column } = this;
    /** @param value - Native scalar. @param outputRow - Destination row. @param outputColumn - Destination column.
     * @returns A new numeric scalar only if its value changed. */
    function precise<Value>(value: Value, outputRow: number, outputColumn: number): Value | NumberValueObject {
      if (!(value instanceof NumberValueObject)) return value;
      const original = value.getValue();
      const next = round!(original, { sheetId, row: outputRow, column: outputColumn });
      if (next === original) return value;
      return NumberValueObject.create(next, value.getPattern()).withDateSystem(value.getDateSystem()).withCustomData(value.getCustomData());
    }
    if (!(result instanceof BaseReferenceObject || result instanceof ArrayValueObject)) {
      return super.setRuntimeData(precise(result, row, column));
    }
    const { startRow, startColumn, endRow, endColumn } = result.getRangePosition();
    if (startRow === endRow && startColumn === endColumn) {
      const first = result.getFirstCell();
      const next = precise(first, row, column);
      return super.setRuntimeData(next === first ? result : next);
    }
    // Native spill checks still own the iteration. Keep large ranges lazy and apply
    // the destination's format when the engine visits each element.
    return super.setRuntimeData(new Proxy(result, {
      /** @param object - Original array or reference. @param property - Native member. @returns The member with its original receiver. */
      get(object, property) {
        if (property === "iterator") {
          return (visit: Parameters<typeof object.iterator>[0]) => object.iterator((cell, y, x) =>
            visit(precise(cell, row + y - startRow, column + x - startColumn), y, x));
        }
        const member: unknown = Reflect.get(object, property, object);
        return typeof member === "function" ? member.bind(object) : member;
      }
    }));
  }
}

/** Installs the display-precision runtime only for a headless workbook that uses it. */
export class UniverDisplayPrecisionPlugin extends Plugin {
  static override pluginName = "QUIREKIT_WORKBOOK_DISPLAY_PRECISION";

  /** @param options - Private services and precision resolver from the authored calculation checkpoint. */
  constructor(private readonly options: {
    /** Private headless calculation services. */ readonly injector: Injector;
    /** Authoritative unit, excluding referenced external workbooks. */ readonly unitId: string;
    /** Rounding using the active worksheet's base number formats. */ readonly round: NonNullable<UniverDisplayPrecisionRuntime["round"]>;
  }) { super(); }

  /** @returns Private services that native calculation controllers share. */
  protected override get _injector(): Injector { return this.options.injector; }

  /** Replaces the native interface before formula controllers acquire their runtime. */
  override onStarting(): void {
    const { injector } = this.options;
    injector.add([UniverDisplayPrecisionRuntime]);
    injector.replace([IFormulaRuntimeService, { useExisting: UniverDisplayPrecisionRuntime }]);
  }

  /** Binds the workbook after the native data model and parser have been registered. */
  override onReady(): void {
    const { injector, unitId, round } = this.options;
    const runtime = injector.get(UniverDisplayPrecisionRuntime);
    runtime.unitId = unitId;
    runtime.round = round;
  }
}

DependentOn(UniverFormulaEnginePlugin)(UniverDisplayPrecisionPlugin);
