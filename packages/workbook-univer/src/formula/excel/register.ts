import { DateSystem } from "@univerjs/core";
import { ArrayValueObject, BaseFunction, ErrorType, ErrorValueObject, functionStatistical, NumberValueObject, StringValueObject,
  type BaseValueObject, type IFunctionService } from "@univerjs/engine-formula";
import { financial } from "./bonds";
import { IrregularRate } from "./irregular-rate";
import { matchPattern } from "./patterns";
import { regexTestName } from "./projection";
import { TrimRange } from "./ranges";
import { statistic } from "./statistics";
import { currency, imsech, valueText } from "./text";

const bonds = ["PRICE", "YIELD", "ODDFPRICE", "ODDFYIELD", "ODDLPRICE", "ODDLYIELD", "YEARFRAC"];
const names = [...bonds, "GAMMA", "TDIST", "T.DIST.2T", "T.DIST.RT", "TINV", "T.INV", "T.INV.2T",
  "CONFIDENCE.T", "DOLLAR", "VALUETOTEXT", "IMSECH", "LEFT", "RIGHT", "REGEXTEST", "REGEXEXTRACT"];

/** Evaluates independent scalar calls while leaving references and publication to the workbook runtime. */
class ExcelFunction extends BaseFunction {
  /** @param builtin - The registered workbook function whose arguments and metadata we retain. */
  constructor(private readonly builtin: BaseFunction) {
    super(builtin.name === "REGEXTEST" ? regexTestName : builtin.name);
    this.minParams = builtin.minParams;
    this.maxParams = builtin.maxParams;
  }

  /** @param inputs - Operands for a single result, after broadcasting.
   * @returns A typed value or the first applicable worksheet error. */
  private scalar(inputs: BaseValueObject[]): BaseValueObject {
    const name = String(this.builtin.name);
    const first = inputs[0]!;
    if (name === "IMSECH") return first.isError() ? first : imsech(first);
    if (name === "REGEXTEST" || name === "REGEXEXTRACT") return matchPattern(this.builtin, first, inputs[1]!);
    if (name === "LEFT" || name === "RIGHT") {
      if (first.isError()) return first;
      const size = inputs[1]?.convertToNumberObjectValue();
      if (size?.isError()) return size;
      const count = Math.trunc(Number(size?.getValue() ?? 1));
      if (count < 0) return ErrorValueObject.create(ErrorType.VALUE);
      const value = first.getValue();
      const text = first.isNull() ? "" : typeof value === "boolean" ? String(value).toUpperCase() : String(value);
      const chars = Array.from(text);
      return StringValueObject.create((name === "LEFT" ? chars.slice(0, count) : chars.slice(Math.max(0, chars.length - count))).join(""));
    }
    const numbers: number[] = [];
    for (let i = name === "VALUETOTEXT" ? 1 : 0; i < inputs.length; i++) {
      const input = inputs[i]!;
      if (input.isError()) return input;
      const number = input.convertToNumberObjectValue();
      if (number.isError()) return number;
      numbers.push(Number(number.getValue()));
    }
    if (name === "VALUETOTEXT") return valueText(first, Math.trunc(numbers[0] ?? 0));
    if (name === "DOLLAR") return currency(numbers[0]!, numbers[1]);
    if (name === "CONFIDENCE.T" && Math.trunc(numbers[2]!) === 1 && numbers[1]! > 0
        && numbers[0]! > 0 && numbers[0]! < 1) return ErrorValueObject.create(ErrorType.DIV_BY_ZERO);
    const result = bonds.includes(name) ? financial(name, numbers, this.getDateSystem() === DateSystem.Date1904 ? 1462 : 0)
      : statistic(name, numbers);
    return Number.isFinite(result) ? NumberValueObject.create(result) : ErrorValueObject.create(ErrorType.NUM);
  }

  /** @param inputs - Native scalar and array operands.
   * @returns Per-cell results, expanding singleton dimensions without copying input ranges. */
  override calculate(...inputs: BaseValueObject[]): BaseValueObject {
    if (inputs.length < this.minParams || inputs.length > this.maxParams) return ErrorValueObject.create(ErrorType.VALUE);
    const arrays = inputs.filter((value): value is ArrayValueObject => value instanceof ArrayValueObject);
    if (!arrays.length) return this.scalar(inputs);
    const rowCount = Math.max(...arrays.map(value => value.getRowCount()));
    const columnCount = Math.max(...arrays.map(value => value.getColumnCount()));
    // A whole row crossed with a whole column must not materialize a worksheet.
    if (rowCount * columnCount > 1_048_576) return ErrorValueObject.create(ErrorType.NUM);
    const calculateValueList = Array.from({ length: rowCount }, (_, row) =>
      Array.from({ length: columnCount }, (_, column) => this.scalar(inputs.map(input => {
        if (!(input instanceof ArrayValueObject)) return input;
        return input.get(input.getRowCount() === 1 ? 0 : row, input.getColumnCount() === 1 ? 0 : column)
          ?? ErrorValueObject.create(ErrorType.NA);
      }))));
    return ArrayValueObject.create({ calculateValueList, rowCount, columnCount,
      unitId: this.unitId ?? "", sheetId: this.subUnitId ?? "", row: this.row, column: this.column });
  }
}

/** @param functions - Registry of this isolated workbook calculation. */
export function registerExcelFunctions(functions: IFunctionService): void {
  if (!functions.getExecutor("TRIMRANGE")) functions.registerExecutors(new TrimRange("TRIMRANGE"));
  if (functions.getExecutor("XIRR")) functions.registerExecutors(new IrregularRate("XIRR"));
  for (const name of names) {
    const builtin = functions.getExecutor(name);
    if (!builtin) continue;
    functions.registerExecutors(new ExcelFunction(builtin));
  }
  // The built-in solver already returns the complete regression matrix.
  // Formula2 exposes that matrix, including the intercept and optional statistics.
  const Linest = functionStatistical.find(([, name]) => name === "LINEST")?.[0];
  if (typeof Linest === "function" && functions.getExecutor("LINEST") instanceof Linest) {
    const regression = new Linest("LINEST");
    regression.returnsLegacyArrayAsScalar = false;
    functions.registerExecutors(regression);
  }
}
