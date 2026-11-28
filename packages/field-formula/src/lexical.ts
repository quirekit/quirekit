import type { FieldInstructionToken } from "./types";

/**
 * Scans bounded flat field codes while retaining exact replacement boundaries.
 *
 * @param source - Full field instruction, without field braces.
 * @returns Tokens, or undefined for malformed, nested or oversized input.
 */
export function tokenizeFieldInstruction(source: string): readonly FieldInstructionToken[] | undefined {
  // Field passes re-read the same instructions on every transaction; tokens are immutable values.
  if (tokenCache.has(source)) return tokenCache.get(source);
  const tokens = scanFieldInstruction(source);
  if (tokenCache.size >= maxCachedInstructions) tokenCache.delete(tokenCache.keys().next().value!);
  tokenCache.set(source, tokens === undefined ? undefined : Object.freeze(tokens.map((token) => Object.freeze(token))));
  return tokenCache.get(source);
}

/** Recently tokenized instructions. */
const tokenCache = new Map<string, readonly FieldInstructionToken[] | undefined>();
/** Distinct instructions retained; documents rarely hold more distinct field codes. */
const maxCachedInstructions = 1024;

/**
 * Scans one instruction without consulting the cache.
 *
 * @param source - Full field instruction, without field braces.
 * @returns Tokens, or undefined for malformed, nested or oversized input.
 */
function scanFieldInstruction(source: string): readonly FieldInstructionToken[] | undefined {
  if (typeof source !== "string" || source.length === 0 || source.length > 8192
    || /[{}\u0000-\u0008\u000b\u000c\u000e-\u001f]/u.test(source)) return undefined;
  const tokens: FieldInstructionToken[] = [];
  let offset = 0;
  while (offset < source.length) {
    if (/\s/u.test(source[offset]!)) { offset += 1; continue; }
    const from = offset;
    const initial = source[offset++]!;
    if (initial === '"') {
      const close = source.indexOf('"', offset);
      if (close < 0) return undefined;
      tokens.push({ kind: "quoted", value: source.slice(offset, close), from, to: close + 1 });
      offset = close + 1;
    } else if (initial === "\\") {
      const next = source[offset++];
      if (next === undefined || /[\s"\\]/u.test(next)) return undefined;
      tokens.push({ kind: "switch", value: next, from, to: offset });
    } else {
      while (offset < source.length && !/[\s"\\]/u.test(source[offset]!)) offset += 1;
      tokens.push({ kind: "word", value: source.slice(from, offset), from, to: offset });
    }
  }
  return tokens.length > 0 ? tokens : undefined;
}
