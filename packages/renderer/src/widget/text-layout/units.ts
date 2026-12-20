import { resolveQuireTextBreaker } from "./break";
import type {
  QuireTextBreaker,
  QuireTextBreakInfo,
  QuireTextBreakKind,
  QuireTextWrapMode
} from "./break";
import type { RunGrapheme } from "./graphemes";

export { type RunGrapheme, segmentRunGraphemes } from "./graphemes";

/**
 * A line-breaking unit: contiguous graphemes of one run that wrap as a group.
 *
 * Word units stay together unless they overflow the line; hard-break units force
 * a new line; space and grapheme units are independent break opportunities.
 */
export interface BreakUnit {
  /** Graphemes that make up the unit, all from one run. */
  readonly graphemes: readonly RunGrapheme[];
  /** Index of the source run shared by every grapheme in this unit. */
  readonly run: number;
  /** Unit text, cached so wrapping does not rebuild it for every width read. */
  readonly text: string;
  /** CSS font shorthand shared by every grapheme in this unit. */
  readonly font: string;
  /** Unit role used by word-aware wrapping. */
  readonly kind: QuireTextBreakKind;
  /** Whether a line may break immediately after this unit. */
  readonly breakAfter: boolean;
  /** Whether this unit must stay unbroken even when it overflows the line. */
  readonly nonBreakingGlue: boolean;
}

/**
 * Builds line-breaking units from a run-tagged grapheme stream.
 *
 * In `word` mode, ASCII word graphemes (and NBSP glue) group into word units,
 * whitespace groups into space units, and every other grapheme (for example CJK)
 * is its own unit; a unit also ends at any grapheme that allows a break after it
 * (an ordinary or soft hyphen). In `anywhere` mode every grapheme is its own
 * unit, so a line may break between any two graphemes.
 *
 * @param graphemes - Run-tagged grapheme stream.
 * @param wrapMode - Wrap strategy controlling word grouping.
 * @param breakerOption - Optional caller breaker; defaults to the baseline.
 * @returns Line-breaking units in source order.
 */
export function buildBreakUnits(
  graphemes: readonly RunGrapheme[],
  wrapMode: QuireTextWrapMode,
  breakerOption?: QuireTextBreaker | undefined
): readonly BreakUnit[] {
  const breaker = resolveQuireTextBreaker(breakerOption);
  const describe = (grapheme: RunGrapheme): QuireTextBreakInfo =>
    breaker.describe(grapheme.text);

  return wrapMode === "anywhere"
    ? buildAnywhereUnits(graphemes, describe)
    : buildWordAwareUnits(graphemes, describe, breaker);
}

/**
 * Builds one unit per grapheme, allowing a break between any two graphemes.
 *
 * @param graphemes - Run-tagged grapheme stream.
 * @param breaker - Resolved breaker used to detect hard breaks.
 * @returns Grapheme-sized units.
 */
function buildAnywhereUnits(
  graphemes: readonly RunGrapheme[],
  describe: (grapheme: RunGrapheme) => QuireTextBreakInfo
): readonly BreakUnit[] {
  return graphemes.map((grapheme) => {
    const info = describe(grapheme);
    return {
      graphemes: [grapheme],
      run: grapheme.run,
      text: grapheme.text,
      font: grapheme.font,
      kind: info.kind === "hardBreak" ? "hardBreak" : "grapheme",
      breakAfter: false,
      nonBreakingGlue: false
    } satisfies BreakUnit;
  });
}

/**
 * Builds word-aware units, grouping ASCII words and whitespace while keeping CJK
 * and other graphemes independent.
 *
 * @param graphemes - Run-tagged grapheme stream.
 * @param breaker - Resolved breaker used to classify and merge segments.
 * @returns Word, space, grapheme, and hard-break units.
 */
function buildWordAwareUnits(
  graphemes: readonly RunGrapheme[],
  describe: (grapheme: RunGrapheme) => QuireTextBreakInfo,
  breaker: QuireTextBreaker
): readonly BreakUnit[] {
  const units: BreakUnit[] = [];
  let current: RunGrapheme[] = [];
  let currentKind: QuireTextBreakKind | null = null;
  let currentInfos: QuireTextBreakInfo[] = [];
  let currentRun = -1;
  let currentText = "";
  let currentFont = "";

  /** Flushes the active unit into the result list. */
  const flush = (): void => {
    if (current.length === 0 || currentKind === null) {
      return;
    }
    const merged = breaker.merge(currentInfos);
    units.push({
      graphemes: current,
      run: currentRun,
      text: currentText,
      font: currentFont,
      kind: currentKind,
      breakAfter: merged.breakAfter,
      nonBreakingGlue: merged.nonBreakingGlue
    });
    current = [];
    currentKind = null;
    currentInfos = [];
    currentRun = -1;
    currentText = "";
    currentFont = "";
  };

  for (const grapheme of graphemes) {
    const info = describe(grapheme);

    if (info.kind === "hardBreak") {
      flush();
      units.push({
        graphemes: [grapheme],
        run: grapheme.run,
        text: grapheme.text,
        font: grapheme.font,
        kind: "hardBreak",
        breakAfter: true,
        nonBreakingGlue: false
      });
      continue;
    }

    if (currentRun !== grapheme.run || currentKind !== info.kind || info.kind === "grapheme" || grapheme.text === "\t") {
      flush();
    }

    current.push(grapheme);
    currentInfos.push(info);
    currentKind = info.kind;
    currentRun = grapheme.run;
    currentText += grapheme.text;
    currentFont = grapheme.font;

    if (info.kind === "grapheme" || info.breakAfter || grapheme.text === "\t") {
      flush();
    }
  }

  flush();
  return units;
}
