import { ArrayValueObject, BaseFunction, ErrorType, ErrorValueObject, type BaseValueObject } from "@univerjs/engine-formula";

/** Removes only the requested empty edges. An interior empty cell retains its position. */
export class TrimRange extends BaseFunction {
  override minParams = 1;
  override maxParams = 3;

  /** @param input - Source rectangular values.
   * @param rowMode - Bit 1 trims the start, bit 2 the end.
   * @param columnMode - Same flags for columns.
   * @returns The smallest requested rectangle or a reference error for an empty result. */
  override calculate(input: BaseValueObject, rowMode?: BaseValueObject, columnMode?: BaseValueObject): BaseValueObject {
    const flags: number[] = [];
    for (const mode of [rowMode, columnMode]) {
      const scalar = mode instanceof ArrayValueObject ? mode.getFirstCell() : mode;
      if (scalar?.isError()) return scalar;
      const number = scalar?.isNull() ? undefined : scalar?.convertToNumberObjectValue();
      if (number?.isError()) return number;
      const mask = Math.trunc(Number(number?.getValue() ?? 3));
      if (!(mask >= 0 && mask <= 3)) return ErrorValueObject.create(ErrorType.VALUE);
      flags.push(mask);
    }
    const rows = flags[0]!;
    const cols = flags[1]!;
    if (!(input instanceof ArrayValueObject)) return input.isNull() && (rows || cols) ? ErrorValueObject.create(ErrorType.REF) : input;
    if (!rows && !cols) return input;
    const height = input.getRowCount();
    const width = input.getColumnCount();
    let top = rows & 1 ? height : 0;
    let bottom = rows & 2 ? 0 : height;
    let left = cols & 1 ? width : 0;
    let right = cols & 2 ? 0 : width;
    input.iterator((value, row, column) => {
      if (value && !value.isNull()) {
        top = Math.min(top, row);
        bottom = Math.max(bottom, row + 1);
        left = Math.min(left, column);
        right = Math.max(right, column + 1);
      }
      return true;
    });
    if (bottom <= top || right <= left) return ErrorValueObject.create(ErrorType.REF);
    return input.slice([top, bottom], [left, right]) ?? ErrorValueObject.create(ErrorType.REF);
  }
}
