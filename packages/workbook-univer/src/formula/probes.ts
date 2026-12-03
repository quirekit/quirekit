import type { Injector, IObjectMatrixPrimitiveType } from "@univerjs/core";
import { FormulaDataModel, ICalculateFormulaService } from "@univerjs/engine-formula";
import { WorkbookError, type WorkbookAddress, type WorkbookFormulaProbe } from "@quirekit/workbook";

/** @param injector - Headless projection whose native values have settled.
 * @param unitId - The workbook whose predicates are evaluated.
 * @param projectNames - Resolves names in each expression's worksheet.
 * @returns A local formula predicate evaluator that does not author cell data. */
export function createUniverFormulaProbes(injector: Injector, unitId: string,
  projectNames: (sheetId: string, formula: string, address: WorkbookAddress) => string) {
  const model = injector.get(FormulaDataModel);
  const engine = injector.get(ICalculateFormulaService);
  /** @param probes - Candidate locations and formulas. @param logicalOnly - Whether numbers count as false.
   * @returns The scalar truth of every predicate in order. */
  return async function testFormulas(probes: readonly WorkbookFormulaProbe[], logicalOnly = false): Promise<readonly boolean[]> {
    const sheets: Record<string, IObjectMatrixPrimitiveType<string[]>> = Object.create(null);
    const positions = probes.map(({ address, formula }) => {
      const { sheetId, row, column } = address;
      const sheet = sheets[sheetId] ??= Object.create(null);
      const entries = (sheet[row] ??= Object.create(null))[column] ??= [];
      return entries.push(projectNames(sheetId, formula, address)) - 1;
    });
    try {
      // The native batch runner provides both settled formula caches and the target coordinates to each predicate.
      const results = (await engine.executeFormulas({ [unitId]: sheets }, model.getHiddenRowsFiltered()))[unitId];
      return probes.map(({ address: { sheetId, row, column } }, index) => {
        const result = results?.[sheetId]?.[row]?.[column]?.[positions[index]!];
        if (!result) throw new Error("The native calculation omitted a predicate.");
        const { value } = result;
        return value === true || !logicalOnly && typeof value === "number" && Number.isFinite(value) && value !== 0;
      });
    } catch (cause) {
      throw new WorkbookError("calculation-failed", logicalOnly ? "工作簿无法完成高级筛选公式试算。"
        : "The workbook could not evaluate its custom validation rules.", { cause });
    }
  };
}
