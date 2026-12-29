import type { QuireTextTabPaint } from "./tabs/types";
import type { QuireTextCharacterGrid } from "./character-grid/types";
import { segmentGraphemes } from "./segments";
import type { QuireTextRun } from "./types";

/** A grapheme cluster tagged with the run it came from and that run's font. */
export interface RunGrapheme {
  /** Resolved character allocation from the source run. */
  readonly characterGrid?: QuireTextCharacterGrid | undefined;
  /** Fixed advance shared by all consecutive members, before visual ordering. */
  readonly inlineFit?: QuireTextRun["inlineFit"];
  /** Cached natural advance before any character-grid allocation. */
  readonly naturalAdvance?: number | undefined;
  /** Candidate boundary gap, discarded when this grapheme starts a physical slot. */
  readonly spacingBefore?: number | undefined;
  /** Advance resolved from the tab stop during wrapping. */
  readonly tabAdvance?: number | undefined;
  /** Paint-only leader resolved with that advance. */
  readonly tab?: QuireTextTabPaint | undefined;
  /** Index of the source run this grapheme belongs to. */
  readonly run: number;
  /** Character offset of the grapheme within its source run's text. */
  readonly offset: number;
  /** The grapheme cluster text. */
  readonly text: string;
  /** CSS font shorthand of the source run, used to measure the grapheme. */
  readonly font: string;
  /** Signed spacing added to this grapheme's measured advance. */
  readonly letterSpacing?: number | undefined;
  /** Spacing an East Asian grapheme or balanced space takes beyond its tracking. */
  readonly wideSpacing?: number | undefined;
  /** `false` when the grapheme advances by its own width whatever its neighbours. */
  readonly kerning?: boolean | undefined;
  /** Horizontal glyph-width ratio; tracking and vertical metrics remain independent. */
  readonly horizontalScale?: number | undefined;
  /** Declared advance for an atomic replacement grapheme. */
  readonly replacementInlineSize?: number | undefined;
  /**
   * BiDi embedding level (UAX #9) of the grapheme, set when a base direction is
   * resolved. Even levels are left-to-right, odd levels right-to-left.
   */
  readonly level?: number;
}

/**
 * Segments each run into grapheme clusters, tagging every grapheme with its run
 * index and font. Graphemes never cross run boundaries, since a run boundary is
 * a style boundary.
 *
 * @param runs - Styled source runs in logical order.
 * @returns A flat grapheme stream preserving run ownership.
 */
export function segmentRunGraphemes(runs: readonly QuireTextRun[]): readonly RunGrapheme[] {
  const out: RunGrapheme[] = [];

  runs.forEach((run, runIndex) => {
    const graphemes = segmentGraphemes(run.text);
    if (run.horizontalScale !== undefined && (!Number.isFinite(run.horizontalScale) || run.horizontalScale <= 0)) {
      throw new RangeError("Horizontal text scale must be positive and finite.");
    }
    if (run.replacement !== undefined && graphemes.length !== 1) {
      throw new RangeError("An inline replacement run must contain exactly one grapheme.");
    }
    const fit = run.inlineFit;
    const eligible = fit && fit.key && Number.isFinite(fit.width) && fit.width > 0
      && !run.replacement && !run.characterGrid && run.direction !== "rtl";
    for (const grapheme of graphemes) {
      out.push({
        run: runIndex,
        offset: grapheme.offset,
        text: grapheme.text,
        font: run.font,
        ...(eligible && !/[\r\n\t]/u.test(grapheme.text) ? { inlineFit: fit } : {}),
        ...(run.characterGrid === undefined ? {} : { characterGrid: run.characterGrid }),
        ...(run.horizontalScale === undefined ? {} : { horizontalScale: run.horizontalScale }),
        ...(run.letterSpacing === undefined
          ? {}
          : { letterSpacing: run.letterSpacing }),
        ...(run.wideSpacing === undefined ? {} : { wideSpacing: run.wideSpacing }),
        ...(run.kerning === undefined ? {} : { kerning: run.kerning }),
        ...(run.replacement === undefined
          ? {}
          : { replacementInlineSize: run.replacement.inlineSize })
      });
    }
  });

  return out;
}
