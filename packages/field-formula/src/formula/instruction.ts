import { tokenizeFieldInstruction } from "../lexical";
import type { FieldFormulaInstructionAnalysis } from "../types";
import { FormulaFailure } from "./failure";
import { isFieldFormulaPicture } from "./format";
import { parseFieldFormula } from "./parser";

/** @param instruction - Complete source beginning with equals. @returns Full formula admission without modifying source. */
export function analyzeFieldFormulaInstruction(instruction: string): FieldFormulaInstructionAnalysis {
  const base = { fieldType: "=" as const, picture: null };
  /** @param diagnostic - Stable preservation reason. @returns Unsupported source projection. */
  const fail = (diagnostic: string): FieldFormulaInstructionAnalysis => ({ ...base, ok: false, diagnostic });
  const tokens = tokenizeFieldInstruction(instruction), start = instruction.search(/=/u);
  if (!tokens || !/^\s*=/u.test(instruction) || start < 0) return fail("malformed-field-formula");
  const firstSwitch = tokens.findIndex(token => token.kind === "switch");
  const end = firstSwitch < 0 ? instruction.length : tokens[firstSwitch]!.from;
  const expression = instruction.slice(start + 1, end).trim();
  let numberPicture: string | null = null, merge = false;
  for (let i = firstSwitch < 0 ? tokens.length : firstSwitch; i < tokens.length; i += 2) {
    const key = tokens[i]!, argument = tokens[i + 1];
    if (key.kind !== "switch" || !argument || argument.kind === "switch") return fail("malformed-field-instruction");
    if (key.value === "#" && numberPicture === null) {
      numberPicture = argument.value;
      if (!isFieldFormulaPicture(numberPicture)) return fail("unsupported-number-picture");
    } else if (key.value === "*" && argument.value.toUpperCase() === "MERGEFORMAT" && !merge) merge = true;
    else return fail("unsupported-field-switch");
  }
  try {
    return { ...base, ok: true, diagnostic: null, formula: { expression, numberPicture, ast: parseFieldFormula(expression) } };
  } catch (error) {
    if (error instanceof FormulaFailure) return fail(error.diagnostic);
    throw error;
  }
}

/** @param expression - Formula without braces or initial equals. @param picture - Optional supported picture. @returns Complete valid source, or undefined. */
export function createFieldFormulaInstruction(expression: string, picture: string | null = null): string | undefined {
  const instruction = `=${expression.trim()}${picture === null ? "" : ` \\# "${picture}"`}`;
  return analyzeFieldFormulaInstruction(instruction).ok ? instruction : undefined;
}

/** @param instruction - Original source. @param expression - New expression. @param picture - New supported picture. @returns Form edit retaining original general-format switch. */
export function editFieldFormulaInstruction(instruction: string, expression: string, picture: string | null): string | undefined {
  const tokens = tokenizeFieldInstruction(instruction);
  if (!tokens || !analyzeFieldFormulaInstruction(instruction).ok) return undefined;
  const merge = tokens.findIndex(token => token.kind === "switch" && token.value === "*");
  const next = createFieldFormulaInstruction(expression, picture);
  return next === undefined ? undefined : `${next}${merge < 0 ? "" : ` ${instruction.slice(tokens[merge]!.from, tokens[merge + 1]!.to)}`}`;
}
