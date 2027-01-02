import { ArrayValueObject, BaseFunction, ErrorType, ErrorValueObject, NumberValueObject,
  type BaseValueObject } from "@univerjs/engine-formula";

/** @param values - Cash flows, in worksheet order.
 * @param dates - Matching day serials.
 * @param guess - Initial annual rate.
 * @returns Excel's selected root, or NaN if the bracket cannot converge. */
function solve(values: number[], dates: number[], guess: number): number {
  if (guess <= -1 || dates.length !== values.length || !values.some(v => v < 0) || !values.some(v => v > 0)) return NaN;
  const initialDay = Math.trunc(dates[0]!);
  const years = dates.map(date => (Math.trunc(date) - initialDay) / 365);
  if (initialDay < 0 || years.some(time => time < 0)) return NaN;
  const step = guess === 0 ? 1e-5 : Math.abs(guess);
  const direction = -Math.sign(values[0]!);

  /** @param rate - Trial rate above minus one.
   * @returns Signed residual and the scale of the discounted cash flows. */
  function balance(rate: number) {
    if (direction === 0) return { value: 0, magnitude: 0 };
    let sum = 0;
    let magnitude = 0;
    for (let i = 0; i < values.length; i++) {
      const amount = values[i]! / (1 + rate) ** years[i]!;
      sum += amount;
      magnitude += Math.abs(amount);
    }
    return { value: direction * sum, magnitude };
  }
  // A negative guess searches only the negative interval. The initial
  // investment orients the search for expenses as well as receipts.
  const initial = balance(0).value;
  const negative = guess < 0 || initial < 0;
  if (negative && (direction === 0 || initial > 0 || step >= 1)) return NaN;
  let low = negative ? -step : 0;
  let high = negative ? 0 : step;
  for (let i = 0; i < 100; i++) {
    if (negative) {
      const { value } = balance(low);
      if (value > 0) break;
      if (value === 0 && initial === 0 && years.every(time => time === 0)) {
        high = low;
        low = -1;
        break;
      }
      high = low;
      low = (low - 1) / 2;
      if (low <= -1) return NaN;
    } else {
      if (balance(high).value <= 0) break;
      low = high;
      high *= 2;
      if (!Number.isFinite(high)) return NaN;
    }
    if (i === 99) return NaN;
  }
  // Both tests matter for steep cash flows near -100%.
  for (let i = 0; i < 100; i++) {
    const rate = (low + high) / 2;
    const { value, magnitude } = balance(rate);
    if (!Number.isFinite(value) || !Number.isFinite(magnitude)) return NaN;
    if (high - low < 1e-8 * (1 + Math.abs(low) + Math.abs(high)) && Math.abs(value) <= 1e-8 * magnitude) return rate;
    if (value > 0) low = rate;
    else high = rate;
  }
  return NaN;
}

/** XIRR consumes aligned vectors as one calculation, without scalar broadcasting. */
export class IrregularRate extends BaseFunction {
  override minParams = 2;
  override maxParams = 3;

  /** @param inputs - Values, dates and optional initial rate.
   * @returns The dated rate or a worksheet error. */
  override calculate(...inputs: BaseValueObject[]): BaseValueObject {
    if (inputs.length < 2 || inputs.length > 3) return ErrorValueObject.create(ErrorType.VALUE);
    const vectors: number[][] = [];
    for (const input of inputs) {
      const values: number[] = [];
      const rows = input instanceof ArrayValueObject ? input.getRowCount() : 1;
      const cols = input instanceof ArrayValueObject ? input.getColumnCount() : 1;
      if (rows * cols > 1_048_576) return ErrorValueObject.create(ErrorType.NUM);
      for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
        const item = input instanceof ArrayValueObject ? input.get(y, x) : input;
        if (!item) return ErrorValueObject.create(ErrorType.VALUE);
        if (item.isError()) return item;
        const number = item.convertToNumberObjectValue();
        if (number.isError()) return number;
        values.push(Number(number.getValue()));
      }
      vectors.push(values);
    }
    const rate = solve(vectors[0]!, vectors[1]!, vectors[2]?.[0] ?? 0.1);
    return Number.isFinite(rate) ? NumberValueObject.create(rate) : ErrorValueObject.create(ErrorType.NUM);
  }
}
