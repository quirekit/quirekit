import { workbookFillAtoms, workbookFillSampleLimit } from "./atoms";
import { evaluateWorkbookFill } from "./parts";
import type { WorkbookFillExample, WorkbookFillHypothesis, WorkbookFillPart } from "./types";

const pathLimit = 32;

/** @param first - One expression prefix. @param second - Another prefix reaching the same seed offset.
 * @returns Prefer a shorter, source-based explanation. */
function rankHypotheses(first: WorkbookFillHypothesis, second: WorkbookFillHypothesis): number {
  return first.cost - second.cost || first.parts.length - second.parts.length;
}

/** @param examples - All authored examples. @returns A small stable set of examples covering different output lengths. */
function representativeExamples(examples: readonly WorkbookFillExample[]): readonly WorkbookFillExample[] {
  const sorted = [...examples].sort((first, second) => first.value.length - second.value.length);
  const samples = new Set<WorkbookFillExample>([sorted[0]!, sorted[sorted.length - 1]!]);
  for (const index of [0, 1, Math.floor(examples.length / 2), examples.length - 1]) {
    const example = examples[index];
    if (example) samples.add(example);
  }
  return [...samples];
}

/** @param examples - Authored examples to match. @returns Verified candidates ordered by expression complexity. */
export function inferWorkbookFill(examples: readonly WorkbookFillExample[]): readonly WorkbookFillHypothesis[] {
  if (!examples.length) return [];
  const training = representativeExamples(examples);
  const seed = training[0]!.value;
  if (seed.length > workbookFillSampleLimit) return [];
  const atoms = workbookFillAtoms(training);
  const paths: WorkbookFillHypothesis[][] = Array.from({ length: seed.length + 1 }, () => []);
  paths[0]!.push({ offsets: training.map(() => 0), cost: 0, parts: [], usesSource: false });

  // Advance all representative samples together. Matching a slice in the first example alone
  // is insufficient when a fragment changes width or order in later examples.
  for (let position = 0; position < seed.length; position++) {
    const states = paths[position]!;
    if (!states.length) continue;
    states.sort(rankHypotheses);
    const literal = String.fromCodePoint(seed.codePointAt(position)!);
    const literals = training.map(() => literal);
    const fragmentOptions = atoms.get(position) ?? [];
    for (const state of states.slice(0, pathLimit)) {
      for (const { part, texts, cost } of fragmentOptions) advance(state, part, texts, cost);
      advance(state, { kind: "literal", value: literal }, literals, 3);
    }
    states.length = 0;
  }

  /** @param state - Previously matched offsets. @param part - Next source or literal. @param texts - Its output for each example.
   * @param cost - Additional complexity. */
  function advance(state: WorkbookFillHypothesis, part: WorkbookFillPart, texts: readonly string[], cost: number): void {
    if (!training.every((example, index) => example.value.startsWith(texts[index]!, state.offsets[index]))) return;
    const offsets = state.offsets.map((offset, index) => offset + texts[index]!.length);
    const at = paths[offsets[0]!]!;
    const previous = state.parts.at(-1);
    const parts: WorkbookFillPart[] = part.kind === "literal" && previous?.kind === "literal"
      ? [...state.parts.slice(0, -1), { kind: "literal", value: previous.value + part.value }] : [...state.parts, part];
    at.push({ offsets, parts, cost: state.cost + cost, usesSource: state.usesSource || part.kind === "source" });
    if (at.length >= pathLimit * 3) {
      at.sort(rankHypotheses);
      at.length = pathLimit;
    }
  }

  // Representative rows bound the search. The full set of authored examples is the final authority.
  return paths[seed.length]!.sort(rankHypotheses).slice(0, pathLimit)
    .filter(state => state.usesSource && training.every((example, index) => state.offsets[index] === example.value.length)
      && examples.every(example => evaluateWorkbookFill(state.parts, example.source) === example.value));
}
