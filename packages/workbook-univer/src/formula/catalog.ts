import { BooleanNumber } from "@univerjs/core";
import { FUNCTION_LIST, FunctionType, type IFunctionService } from "@univerjs/engine-formula";
import english from "@univerjs/engine-formula/locale/en-US";
import chinese from "@univerjs/engine-formula/locale/zh-CN";
import type { WorkbookFormulaCategory, WorkbookFormulaFunction, WorkbookFormulaHelpLocale } from "@quirekit/workbook";

const categories: Partial<Record<FunctionType, WorkbookFormulaCategory>> = {
  [FunctionType.Financial]: "financial",
  [FunctionType.Date]: "date",
  [FunctionType.Math]: "math",
  [FunctionType.Statistical]: "statistics",
  [FunctionType.Lookup]: "lookup",
  [FunctionType.Database]: "database",
  [FunctionType.Text]: "text",
  [FunctionType.Logical]: "logic",
  [FunctionType.Information]: "information",
  [FunctionType.Engineering]: "engineering",
  [FunctionType.Compatibility]: "compatibility",
  [FunctionType.Web]: "web",
  [FunctionType.Array]: "array",
  [FunctionType.User]: "custom"
};

// Keep host objects and non-Excel functions out of the Excel authoring catalog.
const needsWorkbookFeatures = new Set([
  "ANCHORARRAY", "ARRAY_CONSTRAIN", "ARRAYFORMULA", "FILTERXML", "GETPIVOTDATA", "HYPERLINK", "IMAGE", "LAMBDA"
]);

/**
 * @param dictionary - Univer's nested function translations.
 * @param key - Description key from the public metadata table.
 * @returns The actual translation, if present.
 */
function translation(dictionary: object, key: string): string | undefined {
  let current: unknown = dictionary;
  for (const part of key.split(".")) {
    if (typeof current !== "object" || current === null || !Object.hasOwn(current, part)) return undefined;
    current = (current as Record<string, unknown>)[part];
  }
  return typeof current === "string" ? current : undefined;
}

/**
 * @param registry - Actual evaluator registry for the installed calculation projection.
 * @returns A lazy, immutable catalog in each supported help language.
 */
export function createUniverFormulaCatalog(registry: IFunctionService) {
  const cached = new Map<WorkbookFormulaHelpLocale, readonly WorkbookFormulaFunction[]>();

  /** @param locale - Requested language. @returns Guidance for the same registered executors. */
  return function read(locale: WorkbookFormulaHelpLocale): readonly WorkbookFormulaFunction[] {
    const existing = cached.get(locale);
    if (existing) return existing;
    const dictionary = locale === "zh-CN" ? chinese : english;
    /** @param key - Localized description key. @returns Human-readable text or an empty string. */
    const localize = (key: string) => translation(dictionary, key) ?? translation(english, key) ?? "";
    const entries = new Map(FUNCTION_LIST.map(item => [item.functionName, item]));
    for (const [name, description] of registry.getDescriptions()) {
      if (typeof name === "string") entries.set(name, description);
    }
    const functions: WorkbookFormulaFunction[] = [];
    for (const [name, entry] of entries) {
      const executor = registry.getExecutor(name);
      const category = categories[entry.functionType];
      if (!executor || !category || needsWorkbookFeatures.has(name)) continue;
      const summary = localize(entry.abstract) || localize(entry.description);
      const parameters = entry.functionParameter.map(parameter => Object.freeze({
        name: localize(parameter.name) || parameter.name, detail: localize(parameter.detail), example: parameter.example,
        optional: parameter.require !== BooleanNumber.TRUE, repeatable: parameter.repeat === BooleanNumber.TRUE
      }));
      functions.push(Object.freeze({
        name, category, summary, description: localize(entry.description) || summary,
        parameters: Object.freeze(parameters),
        ...(executor.maxParams >= 0 && { maximumArguments: executor.maxParams })
      }));
    }
    const catalog = Object.freeze(functions.sort((left, right) => left.name.localeCompare(right.name, "en-US")));
    cached.set(locale, catalog);
    return catalog;
  };
}
