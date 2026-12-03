import { workbookFillSourceValue } from "./parts";
import type { WorkbookFillExample, WorkbookFillSourcePart, WorkbookFillToken } from "./types";

/** Maximum sample result length for component-wise inference. Longer examples can verify an inferred rule. */
export const workbookFillSampleLimit = 256;

/** One candidate source part and its evaluated text across the training examples. */
interface WorkbookFillAtom {
  /** The expression fragment used to read each row. */
  readonly part: WorkbookFillSourcePart;
  /** Source fragment as it appears in each example. */
  readonly texts: readonly string[];
  /** Relative complexity of the fragment. */
  readonly cost: number;
}

/** @param text - Base example text. @returns Recognized segment types and their seed values for both directions. */
function tokenPatterns(text: string): WorkbookFillToken[] {
  const tokens: WorkbookFillToken[] = [];
  const delimiters = new Set(Array.from(text.matchAll(/[^\p{L}\p{N}\s]/gu), ([separator]) => separator));
  for (const separator of Array.from(delimiters).slice(0, 6)) {
    const fields = text.split(separator);
    if (fields.length < 2) continue;
    for (let field = 0; field < Math.min(fields.length, 8); field++) {
      tokens.push({ kind: "separator", separator, index: field }, { kind: "separator", separator, index: -1 - field });
    }
  }
  const runs = { whitespace: text.trim().split(/\s+/u), letters: text.match(/\p{L}+/gu), digits: text.match(/\d+/gu) };
  for (const kind of ["whitespace", "letters", "digits"] as const) {
    const count = runs[kind]?.length ?? 0;
    for (let index = 0; index < Math.min(count, 8); index++) {
      tokens.push({ kind, index }, { kind, index: -1 - index });
    }
  }
  return tokens;
}

/** @param text - One spelling of the source example. @param output - Seed example's desired output.
 * @returns Prefix, suffix and fixed spans that occur in the seed. Positions count Unicode characters. */
function matchingSlices(text: string, output: string) {
  const input = Array.from(text), desired = Array.from(output);
  if (input.length < 2 || input.length > workbookFillSampleLimit) return [];
  const spans = new Map<number, { start: number; end?: number }>();
  // The next row of this table holds matching lengths from the following source character.
  // This bounds work per source and still finds overlapping segments without rescanning each substring.
  let next = new Uint16Array(desired.length + 1), current = new Uint16Array(desired.length + 1);
  for (let start = input.length - 1; start >= 0; start--) {
    for (let index = desired.length - 1; index >= 0; index--) {
      const length = input[start] === desired[index] ? next[index + 1]! + 1 : 0;
      current[index] = length;
      if (!length || length === input.length) continue;
      const end = start + length;
      spans.set(start * (input.length + 1) + end, end === input.length ? { start: -length } : { start, end });
    }
    [current, next] = [next, current];
  }
  return spans.values();
}

/** @param examples - Short representative rows with the shortest result first.
 * @returns Bounded source fragments indexed by their initial offset in the seed result. */
export function workbookFillAtoms(examples: readonly WorkbookFillExample[]): ReadonlyMap<number, readonly WorkbookFillAtom[]> {
  const first = examples[0]!;
  const byStart = new Map<number, WorkbookFillAtom[]>();
  const padWidths = Array.from(new Set(Array.from(first.value.matchAll(/0[0-9]+/gu), ([digits]) => digits.length))).filter(width => width <= 32);
  for (const [column, raw] of first.source) {
    const seen = new Set<string>();
    /** @param part - Proposed fragment. @param cost - Complexity relative to copying a whole cell. */
    function record(part: WorkbookFillSourcePart, cost: number): void {
      const key = JSON.stringify(part);
      if (seen.has(key)) return;
      seen.add(key);
      const texts = examples.map(example => workbookFillSourceValue(part, example.source));
      const seed = texts[0];
      if (!seed || !texts.every((text, index): text is string => text !== undefined && examples[index]!.value.includes(text))) return;
      const atom = { part, texts, cost };
      for (let offset = first.value.indexOf(seed); offset !== -1; offset = first.value.indexOf(seed, offset + 1)) {
        const atoms = byStart.get(offset) ?? [];
        atoms.push(atom);
        if (atoms.length >= 96) {
          atoms.sort(rankAtoms);
          atoms.length = 48;
        }
        byStart.set(offset, atoms);
      }
    }

    const base = { kind: "source", column } as const;
    const tokenParts: WorkbookFillSourcePart[] = tokenPatterns(raw).map(token => ({ ...base, token }));
    const bases: WorkbookFillSourcePart[] = [base, ...tokenParts];
    if (raw.trim() !== raw) bases.push({ ...base, trim: true });
    for (const part of bases) {
      const text = workbookFillSourceValue(part, first.source);
      if (!text) continue;
      const cost = part.token ? 4 : part.trim ? 3 : 2;
      record(part, cost);
      for (const width of padWidths) {
        if (width > text.length && /^\d+$/u.test(text)) record({ ...part, pad: width }, cost + 1);
      }
      for (const letterCase of ["lower", "upper"] as const) {
        const changed: string = letterCase === "lower" ? text.toLowerCase() : text.toUpperCase();
        if (changed !== text) record({ ...part, letterCase }, cost + 1);
        if (part.token) {
          if (changed.length > 1) record({ ...part, letterCase, slice: { start: 0, end: 1 } }, cost + 2);
        } else if (changed !== text) {
          for (const slice of matchingSlices(changed, first.value)) record({ ...part, letterCase, slice }, cost + 5);
        }
      }
      if (!part.token) {
        for (const slice of matchingSlices(text, first.value)) record({ ...part, slice }, cost + 4);
      } else {
        record({ ...part, slice: { start: 0, end: 1 } }, cost + 1);
      }
    }
  }
  for (const atoms of byStart.values()) {
    atoms.sort(rankAtoms);
    if (atoms.length > 48) atoms.length = 48;
  }
  return byStart;
}

/** @param first - One source atom. @param second - Another source atom.
 * @returns Prefer broad, low-complexity matches over individual characters. */
function rankAtoms(first: WorkbookFillAtom, second: WorkbookFillAtom): number {
  return first.cost - first.texts[0]!.length * 2 - second.cost + second.texts[0]!.length * 2;
}
