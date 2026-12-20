import { ArrayValueObject, ErrorType, FUNCTION_NAMES_STATISTICAL, functionStatistical,
  type BaseValueObject, type IFunctionService } from "@univerjs/engine-formula";

/** @param functions - Isolated workbook registry, including the configured statistical functions. */
export function registerUniverAverage(functions: IFunctionService): void {
  const name = FUNCTION_NAMES_STATISTICAL.AVERAGE;
  const Average = functionStatistical.find(([, key]) => key === name)?.[0];
  if (typeof Average !== "function" || !(functions.getExecutor(name) instanceof Average)) return;

  /** Keep native coercion, implicit intersection, arity and precision for every ordinary calculation. */
  class WorkbookAverage extends Average {
    /** @param inputs - Native scalar and range operands in formula order.
     * @returns The original range error when the aggregate collapsed it to a generic value error. */
    override calculate(...inputs: BaseValueObject[]): BaseValueObject {
      const result = super.calculate(...inputs);
      if (!result.isError() || result.getValue() !== ErrorType.VALUE) return result;
      // Only a failed reduction needs a second look. A preceding scalar may have caused
      // its own conversion error, which a later range must not overwrite.
      for (const input of inputs) {
        if (input instanceof ArrayValueObject) {
          let error: BaseValueObject | undefined;
          input.iterator(value => {
            if (!value?.isError()) return true;
            error = value;
            return false;
          });
          if (error) return error;
        } else if (input?.isError()) return input;
        else if (input?.isString() && super.calculate(input).isError()) return result;
      }
      return result;
    }
  }
  functions.registerExecutors(new WorkbookAverage(name));
}
