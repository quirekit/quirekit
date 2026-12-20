import { workbookFormulaFunctionName } from "../tokens";
import type { WorkbookFormulaToken } from "../types";

/** Spans of one argument in the scanner's array. */
interface Argument {
  /** First token, inclusive. */
  readonly start: number;
  /** Last token, exclusive. */
  readonly end: number;
}

/** One binding visible after its declaration and until its call closes. */
interface Binding {
  /** Name in case-insensitive form. */
  readonly name: string;
  /** First position where the binding is active. */
  readonly from: number;
  /** Index of close parentheses. */
  readonly until: number;
}

/** @param tokens - Formula tokens. @param open - Open parentheses.
 * @returns Top-level arguments and the closing token, if the call is complete. */
function argumentsAt(tokens: readonly WorkbookFormulaToken[], open: number): Argument[] {
  const args: Argument[] = [];
  let depth = 0, start = open + 1;
  for (let i = start; i < tokens.length; i++) {
    const text = tokens[i]!.text;
    if (text === "(") depth++;
    else if (text === ")" && depth-- === 0) return [...args, { start, end: i }];
    else if (depth === 0 && (text === "," || text === ";")) {
      args.push({ start, end: i });
      start = i + 1;
    }
  }
  return [];
}

/** @param tokens - Tokens from one formula. @returns Declarations to skip and their visibility in later arguments. */
export function workbookFormulaLexicalScope(tokens: readonly WorkbookFormulaToken[]) {
  const declared = new Set<number>();
  const bindings: Binding[] = [];
  for (let index = 0; index < tokens.length - 1; index++) {
    if (tokens[index]!.kind !== "word" || tokens[index + 1]!.text !== "(" || tokens[index - 1]?.text === "!") continue;
    const name = workbookFormulaFunctionName(tokens[index]!.text);
    if (name !== "LET" && name !== "LAMBDA") continue;
    const args = argumentsAt(tokens, index + 1);
    const body = args.at(-1);
    if (!body) continue;
    for (let i = 0; i < args.length - 1; i += name === "LET" ? 2 : 1) {
      const arg = args[i]!;
      const token = tokens[arg.start];
      if (arg.end !== arg.start + 1 || token?.kind !== "word") continue;
      const entry = name === "LET" ? args[i + 2] : body;
      if (!entry) continue;
      declared.add(arg.start);
      bindings.push({ name: token.text.replace(/^_xlpm\./iu, "").toUpperCase(), from: entry.start, until: body.end });
    }
  }
  const empty: ReadonlySet<string> = new Set();
  return {
    declared,
    /** @param index - Candidate identifier. @returns Active lexical names at the token. */
    locals(index: number): ReadonlySet<string> {
      return bindings.length ? new Set(bindings.filter(({ from, until }) => index >= from && index < until).map(({ name }) => name)) : empty;
    }
  };
}
