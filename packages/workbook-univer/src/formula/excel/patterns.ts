import { BaseValueObject, ErrorType, ErrorValueObject, StringValueObject, type BaseFunction } from "@univerjs/engine-formula";

/** @param pattern - Worksheet regular expression.
 * @returns An equivalent pattern for whole-match extraction. Escapes and character classes stay opaque. */
function wholeMatch(pattern: string): string {
  let output = "";
  let bracket = false;
  for (let i = 0; i < pattern.length; i++) {
    const char = pattern[i]!;
    output += char;
    if (char === "\\") output += pattern[++i] ?? "";
    else if (char === "[") bracket = true;
    else if (char === "]") bracket = false;
    else if (!bracket && char === "(" && pattern[i + 1] !== "?") output += "?:";
  }
  return output;
}

/** @param executor - Workbook's existing pattern matcher.
 * @param source - Input string.
 * @param pattern - Excel pattern.
 * @returns The complete match, a test result or a worksheet error. */
export function matchPattern(executor: BaseFunction, source: BaseValueObject, pattern: BaseValueObject): BaseValueObject {
  if (source.isError()) return source;
  if (pattern.isError()) return pattern;
  const extract = executor.name === "REGEXEXTRACT";
  const raw = String(pattern.getValue());
  // The installed matcher can consume a fixed positive prefix. Capture only
  // the suffix when extracting. Never execute user patterns as JS code.
  const prefix = /^\(\?<=([\p{L}\p{N}_ -]+)\)(.+)$/u.exec(raw);
  let projected = extract ? wholeMatch(raw) : raw;
  if (prefix && !prefix[2]!.includes("|")) {
    const suffix = wholeMatch(prefix[2]!);
    projected = prefix[1]! + (extract ? "(" + suffix + ")" : "(?:" + suffix + ")");
  }
  const result = executor.calculate(source, projected === raw ? pattern : StringValueObject.create(projected));
  if (!(result instanceof BaseValueObject)) return ErrorValueObject.create(ErrorType.VALUE);
  return result.isError() && result.getValue() === ErrorType.REF ? ErrorValueObject.create(ErrorType.VALUE) : result;
}
