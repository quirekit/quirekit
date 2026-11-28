import { tokenizeFieldInstruction } from "../lexical";
import type { FieldInstruction, FieldInstructionParseOptions, FieldInstructionSwitch } from "../types";

/** General format switches that always take one argument: text case or numbering, number picture and date picture. */
const generalValuedSwitches = ["*", "#", "@"];

/**
 * Splits a flat field code into its field name, positional arguments and switches.
 *
 * @param source - Field code without braces, such as `SEQ 图 \* ARABIC \s 1`.
 * @param options - Field-specific switches that take one argument, beyond `\*`, `\#` and `\@`.
 * @returns Parsed instruction, or undefined for malformed input or a valued switch without its argument.
 */
export function parseFieldInstruction(source: string, options?: FieldInstructionParseOptions): FieldInstruction | undefined {
  const tokens = tokenizeFieldInstruction(source);
  const head = tokens?.[0];
  if (!tokens || head?.kind !== "word") return undefined;
  const valued = new Set([...generalValuedSwitches, ...(options?.valued ?? [])]);
  const args: string[] = [], switches: FieldInstructionSwitch[] = [];
  for (let index = 1; index < tokens.length; index += 1) {
    const token = tokens[index]!;
    if (token.kind !== "switch") {
      args.push(token.value);
      continue;
    }
    if (!valued.has(token.value)) { switches.push({ name: token.value }); continue; }
    const value = tokens[index + 1];
    if (value === undefined || value.kind === "switch") return undefined;
    switches.push({ name: token.value, value: value.value });
    index += 1;
  }
  return { name: head.value.toUpperCase(), args, switches };
}

/**
 * Writes a parsed instruction back as a field code, quoting values that hold whitespace or are empty.
 *
 * @param instruction - Field name, arguments and switches.
 * @returns Canonical field code.
 */
export function formatFieldInstruction(instruction: FieldInstruction): string {
  const parts = [instruction.name, ...instruction.args.map(quote)];
  for (const item of instruction.switches) parts.push(`\\${item.name}`, ...(item.value === undefined ? [] : [quote(item.value)]));
  return parts.join(" ");
}

/**
 * Reads the value of the last occurrence of a switch, which wins in Word.
 *
 * @param instruction - Parsed instruction.
 * @param name - Switch character, case-sensitive (`\* roman` and `\* ROMAN` differ in value, not name).
 * @returns Switch value, `true` for a present flag, or undefined when absent.
 */
export function readFieldSwitch(instruction: FieldInstruction, name: string): string | true | undefined {
  for (let index = instruction.switches.length - 1; index >= 0; index -= 1) {
    const item = instruction.switches[index]!;
    if (item.name === name) return item.value ?? true;
  }
  return undefined;
}

/** @param value - Argument or switch value. @returns Token that the lexer reads back as the same value. */
function quote(value: string): string {
  return value === "" || /[\s"\\]/u.test(value) ? `"${value}"` : value;
}
