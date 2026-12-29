import type { MathExpression, MathFunction, MathOperator, MathScripts, MathSequence, MathStyled, MathText } from "@quirekit/math";
import type { EncodeContext } from "./context";
import { scriptElement, slot, slotOf } from "./structures";
import { limitOperatorNames, naryCharacters } from "./tables";
import type { OmmlElement, OmmlNode } from "../types";
import { element, properties, property, run } from "../xml/build";

/**
 * Encodes the operand slot of an operator or function.
 * @param body - Grouped operand.
 * @param operand - Implicit operand taken from the following sibling.
 * @param context - Encoding context.
 * @returns `m:e`.
 */
function operandSlot(body: MathSequence | undefined, operand: MathExpression | undefined, context: EncodeContext): OmmlElement {
  return body === undefined ? slotOf("m:e", operand, context) : slot("m:e", body, context);
}

/**
 * Builds a `func` around an encoded name.
 * @param name - Encoded function name content.
 * @param argument - Encoded `m:e`.
 * @returns `m:func`.
 */
function functionElement(name: readonly OmmlNode[], argument: OmmlElement): OmmlElement {
  return element("m:func", [properties("m:funcPr"), element("m:fName", name), argument]);
}

/**
 * Encodes large operators as `nary` and limit-like operators as functions with limits.
 * @param operator - Operator.
 * @param operand - Implicit operand.
 * @param context - Encoding context.
 * @returns OMML structure.
 */
export function encodeOperator(operator: MathOperator, operand: MathExpression | undefined, context: EncodeContext): OmmlElement {
  const argument = operandSlot(operator.body, operand, context);
  const character = naryCharacters[operator.name] ?? customCharacter(operator);
  if (character !== undefined) {
    // Word's LaTeX input always states the limit location explicitly.
    return element("m:nary", [
      properties("m:naryPr",
        character === "" && operator.symbol === undefined ? undefined : property("m:chr", character),
        property("m:limLoc", operator.placement === "side" ? "subSup" : "undOvr"),
        operator.lower === undefined ? property("m:subHide", "1") : undefined,
        operator.upper === undefined ? property("m:supHide", "1") : undefined),
      slot("m:sub", operator.lower, context),
      slot("m:sup", operator.upper, context),
      argument
    ]);
  }
  const name = operator.symbol === undefined
    ? [run(limitOperatorNames[operator.name] ?? operator.name, { sty: "p" })]
    : context.encodeSequence(operator.symbol, context);
  return functionElement(limitedName(name, operator.lower, operator.upper, operator.placement === "side", context), argument);
}

/**
 * Reads an operator without a command of its own that Word draws as a large operator.
 * @param operator - Operator.
 * @returns Its character, empty for an invisible operator, or undefined for a named one.
 */
function customCharacter(operator: MathOperator): string | undefined {
  if (operator.symbol === undefined) return undefined;
  const [only, ...others] = operator.symbol.children;
  if (only === undefined) return "";
  return others.length === 0 && only.kind === "symbol" && !/[\p{L}\p{N}]/u.test(only.value) ? only.value : undefined;
}

/**
 * Attaches scripts or limits to a function name.
 * @param name - Encoded name.
 * @param lower - Lower script or limit.
 * @param upper - Upper script or limit.
 * @param side - Whether they sit beside the name instead of below and above it.
 * @param context - Encoding context.
 * @returns Content of `m:fName`.
 */
function limitedName(name: readonly OmmlNode[], lower: MathSequence | undefined, upper: MathSequence | undefined, side: boolean, context: EncodeContext): readonly OmmlNode[] {
  if (lower === undefined && upper === undefined) return name;
  if (side) return [scriptElement(element("m:e", name), lower, upper, context)];
  let limited = name;
  if (lower !== undefined) limited = [element("m:limLow", [properties("m:limLowPr"), element("m:e", limited), slot("m:lim", lower, context)])];
  if (upper !== undefined) limited = [element("m:limUpp", [properties("m:limUppPr"), element("m:e", limited), slot("m:lim", upper, context)])];
  return limited;
}

/**
 * Finds the `\operatorname` that an expression applies, with or without scripts.
 * @param expression - Expression.
 * @returns Operator-name command, or undefined.
 */
export function operatorName(expression: MathExpression): MathStyled | undefined {
  const base = expression.kind === "scripts" ? expression.base : expression;
  return base.kind === "styled" && base.name.startsWith("operatorname") ? base : undefined;
}

/**
 * Encodes `\operatorname` with its scripts as a function; the starred form stacks them as limits.
 * @param name - Operator-name command.
 * @param scripts - Scripts around it, when written.
 * @param operand - Implicit argument.
 * @param context - Encoding context.
 * @returns `m:func`.
 */
export function encodeOperatorName(name: MathStyled, scripts: MathScripts | undefined, operand: MathExpression | undefined, context: EncodeContext): OmmlElement {
  const content = context.encodeSequence(name.content, { ...context, style: { ...context.style, sty: "p" } });
  return functionElement(limitedName(content, scripts?.subscript, scripts?.superscript, name.name === "operatorname", context), slotOf("m:e", operand, context));
}

/**
 * Encodes a named function; scripts attach to the name.
 * @param fn - Function.
 * @param operand - Implicit argument.
 * @param context - Encoding context.
 * @returns `m:func`.
 */
export function encodeFunction(fn: MathFunction, operand: MathExpression | undefined, context: EncodeContext): OmmlElement {
  const name = run(fn.name, { sty: "p" });
  const scripted = fn.subscript === undefined && fn.superscript === undefined
    ? name
    : scriptElement(element("m:e", [name]), fn.subscript, fn.superscript, context);
  return functionElement([scripted], operandSlot(fn.argument, operand, context));
}

/**
 * Encodes text-mode content as normal-text runs; nested formulas stay math.
 * @param text - Text command.
 * @param context - Encoding context.
 * @returns OMML nodes.
 */
export function encodeText(text: MathText, context: EncodeContext): OmmlNode[] {
  const sty = text.name === "textbf" ? "b" as const : text.name === "textit" ? "i" as const : undefined;
  return text.parts.flatMap(part => part.kind === "run"
    // Word's math zone swallows ordinary spaces, so text spaces are written as no-break spaces.
    ? (part.value === "" ? [] : [run(part.value.replace(/ /gu, "\u00A0"), { nor: true, sty })])
    : context.encodeSequence(part, context));
}
