import { BaseFunction, BaseReferenceObject, ErrorType, ErrorValueObject, type FunctionVariantType, type IFunctionService } from "@univerjs/engine-formula";
import { isUniverArraySourceFormula } from "./spill";

/** Resolves the current array range through the native calculation's reference object. */
class UniverSpillReference extends BaseFunction {
  override needsReferenceObject = true;
  override minParams = 1;
  override maxParams = 1;

  /** @param input - Resolved source operand in the current native calculation. @returns The array rectangle or a reference error. */
  override calculate(input: FunctionVariantType) {
    const missing = ErrorValueObject.create(ErrorType.REF);
    if (!(input instanceof BaseReferenceObject) || input.getUnitId() !== this.unitId || input.isExceedRange()) return missing;
    const point = input.getRangePosition();
    const { startRow: row, startColumn: column, endRow, endColumn } = point;
    if (row !== endRow || column !== endColumn) return missing;

    // A finished source may have retired its earlier rectangle during this calculation.
    const current = input.getCurrentRuntimeActiveArrayFormulaRange()?.[row]?.[column];
    const runtimeCell = input.getCurrentRuntimeSheetData()?.getValue(row, column);
    const earlier = !runtimeCell || runtimeCell.f ? input.getCurrentActiveArrayFormulaRange()?.[row]?.[column] : undefined;
    const value = input.getCellByPosition(row, column);
    if (value.isError() && value.getValue() === ErrorType.SPILL) return missing;
    const range = current ?? earlier;
    if (range) return this.createReferenceObject(input, range);

    // Explicit array functions can be represented as a scalar after shrinking to one value.
    const formula = input.getCurrentActiveSheetData()?.cellData.getValue(row, column)?.f;
    return formula && isUniverArraySourceFormula(formula) && !value.isError() && !value.isNull()
      ? this.createReferenceObject(input, point) : missing;
  }
}

/** @param functions - Executor service owned by this headless projection. */
export function registerUniverSpillReference(functions: IFunctionService): void {
  functions.registerExecutors(new UniverSpillReference("ANCHORARRAY"));
}
