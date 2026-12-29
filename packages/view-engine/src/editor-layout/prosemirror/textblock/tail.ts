import type { QuireTextBaseDirection } from "@quirekit/renderer";
import type { CanvasTextblockTailShapeCacheEntry } from "../../../layout/cache";
import {
  copyRetainedTextblockFragmentPrefix,
  findConvergedSuffixLine,
  findFirstRetainedTextblockLineStartingAtOrAfter,
  findQuireTextblockTailReuseCheckpoint,
  fragmentRowStart,
  fragmentRowEnd,
  mergeRetainedPrefixWithSuffix,
  mergeTextblockConvergedSuffixFragments,
  mergeTextblockFragmentRanges,
  resolveQuireTextRestartOffset,
  type QuireTextFragment,
  type QuireTextblockTailTextEditHint,
  type QuireTextblockTailCheckpoint
} from "@quirekit/layout/text";
import { layoutQuireInlineTextFragmentsFromQuireLayout, type QuireInlineTextRun } from "@quirekit/layout/inline";
import type { ShapeTextblockFragmentsRequest } from "./shaping/types";
import { projectTextblockLineOptions } from "./shaping/options/line";
export type { QuireTextblockTailTextEditHint } from "@quirekit/layout/text";

const signatureSeparator = "\u0000";
const maxConvergenceLookaheadLines = 192;
const convergenceLookaheadLineBudgets = [2, 32, 96, maxConvergenceLookaheadLines];

/**
 * Shapes suffixes and bounded probe windows with one canonical line policy.
 * @param request - Retained-tail context and measurement capabilities.
 * @param run - Exact source window selected by the caller.
 * @param y - Textblock-local top of the first reshaped line.
 * @param fragmentStartIndex - Stable first fragment identity after the retained prefix.
 * @param traceName - Existing stage name, preserving diagnostic work accounting.
 * @returns Fresh fragments without changing convergence bounds or retained prefixes.
 */
function layoutTextblockTailRun(
  request: QuireTextblockTailReuseRequest,
  run: QuireInlineTextRun,
  y: number,
  fragmentStartIndex: number,
  traceName: string
): readonly QuireTextFragment[] {
  return traceTextblockTailStage(request, traceName, () =>
    layoutQuireInlineTextFragmentsFromQuireLayout({
      id: request.id,
      runs: [run],
      rect: { x: 0, y, width: request.width, height: request.metrics.lineHeight },
      ...projectTextblockLineOptions(request),
      fragmentStartIndex,
      ...(shouldForceTailNativeMetricLayout(request) ? { forceNativeMetricLayout: true } : {})
    })
  );
}

/** Diagnostic outcome emitted by one textblock tail reuse attempt. */
export type QuireTextblockTailReuseOutcome =
  | "suffix-hit"
  | "converged-suffix-hit"
  | "convergence-miss"
  | "miss";

/** Result of a bounded suffix-window reuse attempt. */
interface QuireTextblockTailWindowReuseResult {
  /** Fragments assembled for the current textblock. */
  readonly fragments: readonly QuireTextFragment[];
  /** Cache outcome that should be recorded for the assembled fragments. */
  readonly outcome: QuireTextblockTailReuseOutcome;
  /** Successful convergence probe size that can seed the next local edit. */
  readonly convergenceLookaheadLines?: number | undefined;
}

/** Request for trying to reuse a previous textblock local-shape entry. */
export interface QuireTextblockTailReuseRequest extends Pick<ShapeTextblockFragmentsRequest,
  "id" | "metrics" | "baseDirection" | "contentStart" | "options" | "avoidPunctuationBreaks" | "autoSpacing" | "lineFit"
  | "fontLineExtents"> {
  /** Previous retained simple textblock shape. */
  readonly previous: CanvasTextblockTailShapeCacheEntry;
  /** Current single inline run collected from the textblock. */
  readonly run: QuireInlineTextRun;
  /** Style and direction signature for the current single run. */
  readonly runSignature: string;
  /** Optional textblock-local pure text edit derived from transaction steps. */
  readonly dirtyTextEdit?: QuireTextblockTailTextEditHint | undefined;
  /** Optional textblock-local dirty offset derived from transaction mapping. */
  readonly dirtyTextOffset?: number | undefined;
  /** Available content width for inline layout. */
  readonly width: number;
  /** Optional diagnostic callback for cache counters and slow-log analysis. */
  readonly onReuseOutcome?:
    | ((outcome: QuireTextblockTailReuseOutcome) => void)
    | undefined;
  /** Optional callback receiving the successful bounded convergence probe size. */
  readonly onConvergedSuffixLookahead?:
    | ((lookaheadLines: number) => void)
    | undefined;
}

/**
 * Creates a style-and-direction signature for a single inline run.
 *
 * @param run - Inline run whose style fields are included.
 * @param baseDirection - Resolved paragraph base direction.
 * @returns Stable signature for comparing two local-reuse candidates.
 */
export function createQuireTextblockTailRunSignature(
  run: QuireInlineTextRun,
  baseDirection: QuireTextBaseDirection
): string {
  return [
    baseDirection,
    run.font,
    run.color ?? "",
    run.backgroundColor ?? "",
    run.textDecoration?.join("|") ?? "",
    run.underline?.style ?? "", run.underline?.color ?? "",
    run.emphasisMark ?? "",
    run.glyphEffects?.join("|") ?? "", JSON.stringify(run.textEffect) ?? "",
    run.hiddenText ?? "", run.kerning ?? "",
    run.marks.join("|"),
    createQuireTextblockReplacementSignature(run)
  ].join(signatureSeparator);
}

/**
 * Signs an inline object's resolved extent; prepared graphics can change it without a node change.
 * @param run - Shaping run.
 * @returns Extent signature, or an empty string for text runs.
 */
export function createQuireTextblockReplacementSignature(run: QuireInlineTextRun): string {
  const replacement = run.replacement;
  return replacement === undefined
    ? ""
    : `${replacement.inlineSize}x${replacement.blockSize}@${replacement.baselineOffset ?? ""}`;
}

/**
 * Attempts to reuse previous long-textblock fragments before a local edit.
 *
 * @param request - Previous retained shape plus the current single-run layout inputs.
 * @returns Reused-prefix plus re-shaped-suffix fragments, or undefined on fallback.
 */
export function tryReuseQuireTextblockTailFragments(
  request: QuireTextblockTailReuseRequest
): readonly QuireTextFragment[] | undefined {
  if (
    request.previous.runSignature !== request.runSignature ||
    request.previous.text.includes("\n") ||
    request.run.text.includes("\n")
  ) {
    recordTextblockTailReuseOutcome(request, "miss");
    return undefined;
  }

  const restartOffset = resolveQuireTextRestartOffset(
    request.previous.text, request.run.text, request.dirtyTextEdit, request.dirtyTextOffset
  );
  if (restartOffset === undefined) {
    recordTextblockTailReuseOutcome(request, "miss");
    return undefined;
  }

  const checkpoint = findQuireTextblockTailReuseCheckpoint(
    request.previous.fragments,
    request.contentStart,
    restartOffset,
    request.previous.lineCheckpoints,
    resolveQuireTextblockTailCheckpointLookback(request.dirtyTextEdit)
  );
  if (checkpoint === undefined) {
    recordTextblockTailReuseOutcome(request, "miss");
    return undefined;
  }

  if (checkpoint.textOffset >= request.run.text.length) {
    recordTextblockTailReuseOutcome(request, "suffix-hit");
    return copyRetainedTextblockFragmentPrefix(
      checkpoint.sourceFragments,
      checkpoint.prefixEndIndex
    );
  }

  const convergedResult =
    request.dirtyTextEdit === undefined
      ? undefined
      : tryReuseQuireTextblockConvergedSuffix({
          request,
          checkpoint,
          textEdit: request.dirtyTextEdit
        });

  if (convergedResult !== undefined) {
    recordTextblockTailReuseOutcome(request, convergedResult.outcome);
    if (convergedResult.convergenceLookaheadLines !== undefined) {
      request.onConvergedSuffixLookahead?.(
        convergedResult.convergenceLookaheadLines
      );
    }
    return convergedResult.fragments;
  }

  const suffixRun = createWindowRun(
    request.run,
    request.contentStart,
    checkpoint.textOffset
  );
  const suffixFragments = layoutTextblockTailRun(
    request, suffixRun, checkpoint.y,
    checkpoint.prefixEndIndex,
    "layout:collect:textblock-tail:suffix"
  );

  recordTextblockTailReuseOutcome(request, "suffix-hit");
  return mergeRetainedPrefixWithSuffix(
    checkpoint.sourceFragments,
    checkpoint.prefixEndIndex,
    suffixFragments
  );
}

/**
 * Chooses how far before an edit the retained line checkpoint must restart.
 *
 * Deletions can let the previous line pull text from the edited line, so they
 * keep the conservative one-line lookback. Pure insertions only make the edited
 * line and following suffix more constrained, so the affected line is a safe
 * restart point.
 *
 * @param textEdit - Transaction-derived text edit metadata, when available.
 * @returns Number of previous lines to include in the restart window.
 */
function resolveQuireTextblockTailCheckpointLookback(
  textEdit: QuireTextblockTailTextEditHint | undefined
): number {
  return textEdit !== undefined && textEdit.inserted > 0 && textEdit.deleted === 0
    ? 0
    : 1;
}

/**
 * Reuses the retained suffix after local line wrapping converges again.
 *
 * The normal tail path keeps the prefix before the edit and reshapes everything
 * after it. For very long paragraphs edited in the middle, that still reshapes
 * many unchanged lines. This bridge shapes only a bounded window after the
 * checkpoint, looks for a line whose text, range, x geometry, and caret stops
 * match the previous retained line shifted by the text edit delta, then appends
 * the remaining previous lines with updated ids, ranges, and y coordinates.
 *
 * @param input - Tail reuse request, restart checkpoint, and precise text edit.
 * @returns Retained-prefix plus current window plus shifted retained suffix, or undefined.
 */
function tryReuseQuireTextblockConvergedSuffix(input: {
  readonly request: QuireTextblockTailReuseRequest;
  readonly checkpoint: QuireTextblockTailCheckpoint;
  readonly textEdit: QuireTextblockTailTextEditHint;
}): QuireTextblockTailWindowReuseResult | undefined {
  const { request, checkpoint, textEdit } = input;
  const previousFragments = checkpoint.sourceFragments;
  const rangeDelta = textEdit.inserted - textEdit.deleted;
  const previousStableOffset = textEdit.offset + textEdit.deleted;
  const firstCandidateIndex = Math.max(
    checkpoint.prefixEndIndex,
    findFirstRetainedTextblockLineStartingAtOrAfter(
      request.previous,
      request.contentStart,
      previousStableOffset
    )
  );
  if (firstCandidateIndex >= previousFragments.length) {
    return undefined;
  }

  if (rangeDelta === 0) {
    return undefined;
  }

  return tryReuseQuireTextblockConvergedSuffixInStages({
    request,
    checkpoint,
    firstCandidateIndex,
    rangeDelta
  });
}

/**
 * Expands the convergence probe from a short window to the full safety window.
 *
 * The common held-key path usually re-stabilizes within a handful of visual
 * lines. Probing the entire 192-line safety window up front makes every
 * successful middle-of-paragraph insert pay the worst-case cost, so this loop
 * asks for 32, then 96, then the full window only when needed.
 *
 * @param input - Tail request, checkpoint, candidate start, and text delta.
 * @returns Converged suffix reuse, fallback suffix reuse, or undefined.
 */
function tryReuseQuireTextblockConvergedSuffixInStages(input: {
  readonly request: QuireTextblockTailReuseRequest;
  readonly checkpoint: QuireTextblockTailCheckpoint;
  readonly firstCandidateIndex: number;
  readonly rangeDelta: number;
}): QuireTextblockTailWindowReuseResult | undefined {
  const { request, checkpoint, firstCandidateIndex, rangeDelta } = input;
  const previousFragments = checkpoint.sourceFragments;
  let previousMaxCandidateIndex = -1;
  let previousWindowFragments: readonly QuireTextFragment[] | undefined;
  let fallbackWindowFragments: readonly QuireTextFragment[] | undefined;

  for (const lookaheadLines of createQuireTextblockTailConvergenceLookaheadLineBudgets(
    request.previous.convergenceLookaheadLines
  )) {
    const maxCandidateIndex = Math.min(
      previousFragments.length - 1,
      firstCandidateIndex + lookaheadLines
    );
    if (maxCandidateIndex <= previousMaxCandidateIndex) {
      continue;
    }
    previousMaxCandidateIndex = maxCandidateIndex;

    const windowFragments = layoutQuireTextblockConvergenceWindow({
      request,
      checkpoint,
      maxCandidateIndex,
      rangeDelta,
      lookaheadLines,
      ...(previousWindowFragments === undefined
        ? {}
        : { previousWindowFragments })
    });
    if (windowFragments === undefined) {
      return undefined;
    }
    previousWindowFragments = windowFragments;
    fallbackWindowFragments = windowFragments;

    const convergence = findConvergedSuffixLine({
      previousFragments,
      windowFragments,
      firstCandidateIndex,
      maxCandidateIndex,
      rangeDelta
    });

    if (convergence !== undefined) {
      return createConvergedTextblockSuffixResult({
        request,
        checkpoint,
        windowFragments,
        convergence,
        rangeDelta,
        lookaheadLines
      });
    }
  }

  if (fallbackWindowFragments === undefined) {
    return undefined;
  }

  recordTextblockTailReuseOutcome(request, "convergence-miss");
  return reuseQuireTextblockWindowPrefixFallback({
    request,
    checkpoint,
    windowFragments: fallbackWindowFragments
  });
}

/**
 * Lays out one bounded convergence probe window.
 *
 * @param input - Tail request, checkpoint, candidate bound, and text delta.
 * @returns Probe fragments, or undefined when the candidate bound is invalid.
 */
function layoutQuireTextblockConvergenceWindow(input: {
  readonly request: QuireTextblockTailReuseRequest;
  readonly checkpoint: QuireTextblockTailCheckpoint;
  readonly maxCandidateIndex: number;
  readonly rangeDelta: number;
  readonly lookaheadLines: number;
  /** Previously shaped smaller probe window for incremental expansion. */
  readonly previousWindowFragments?: readonly QuireTextFragment[] | undefined;
}): readonly QuireTextFragment[] | undefined {
  const {
    request,
    checkpoint,
    maxCandidateIndex,
    rangeDelta,
    lookaheadLines
  } = input;
  const maxCandidateEndOffset = resolveRetainedTextblockLineEndOffset({
    request,
    maxCandidateIndex
  });

  if (maxCandidateEndOffset === undefined || maxCandidateEndOffset <= checkpoint.textOffset) {
    return undefined;
  }

  const windowEndOffset = Math.min(
    request.run.text.length,
    maxCandidateEndOffset + rangeDelta
  );
  if (windowEndOffset <= checkpoint.textOffset) {
    return undefined;
  }

  const expandedWindow = expandQuireTextblockConvergenceWindow(input, windowEndOffset);
  if (expandedWindow !== undefined) {
    return expandedWindow;
  }

  const windowRun = createWindowRun(
    request.run,
    request.contentStart,
    checkpoint.textOffset,
    windowEndOffset
  );

  return layoutTextblockTailRun(
    request, windowRun, checkpoint.y,
    checkpoint.prefixEndIndex,
    `layout:collect:textblock-tail:convergence-window:${lookaheadLines}`
  );
}

/**
 * Resolves a retained line's local end offset for a convergence probe bound.
 *
 * @param input - Tail request plus the retained line index to inspect.
 * @returns Textblock-local line end offset, or undefined when unavailable.
 */
function resolveRetainedTextblockLineEndOffset(input: {
  /** Tail reuse request carrying retained checkpoint metadata. */
  readonly request: QuireTextblockTailReuseRequest;
  /** Previous retained line index used as the probe bound. */
  readonly maxCandidateIndex: number;
}): number | undefined {
  const { request } = input;
  const end = fragmentRowEnd(request.previous.fragments, input.maxCandidateIndex) - 1;
  const fragment = request.previous.fragments[end];
  return request.previous.lineCheckpoints?.toOffsets[end]
    ?? (fragment === undefined ? undefined : fragment.range.to - request.contentStart);
}

/**
 * Expands a larger convergence probe from a previously shaped smaller window.
 *
 * Greedy line breaking makes every line except the smaller window's final
 * truncated line stable when more text is appended. Reusing those stable lines
 * avoids re-measuring the same prefix for 32/96/192-line probes while still
 * re-laying the only line whose break can change.
 *
 * @param input - Tail request, checkpoint, candidate bound, and previous window.
 * @param windowEndOffset - Current probe end offset in textblock-local coordinates.
 * @returns Expanded probe window, or undefined when a full probe is required.
 */
function expandQuireTextblockConvergenceWindow(
  input: {
    /** Tail reuse request carrying text and layout inputs. */
    readonly request: QuireTextblockTailReuseRequest;
    /** Retained checkpoint that anchors the probe window. */
    readonly checkpoint: QuireTextblockTailCheckpoint;
    /** Probe size used for diagnostics. */
    readonly lookaheadLines: number;
    /** Previously shaped smaller probe window. */
    readonly previousWindowFragments?: readonly QuireTextFragment[] | undefined;
  },
  windowEndOffset: number
): readonly QuireTextFragment[] | undefined {
  const { request, checkpoint, lookaheadLines, previousWindowFragments } = input;
  if (previousWindowFragments === undefined || previousWindowFragments.length <= 1) {
    return undefined;
  }

  const stableWindowEndIndex = fragmentRowStart(previousWindowFragments, previousWindowFragments.length - 1);
  const restartFragment = previousWindowFragments[stableWindowEndIndex];
  if (restartFragment === undefined) {
    return undefined;
  }

  const restartOffset = Math.max(
    checkpoint.textOffset,
    restartFragment.range.from - request.contentStart
  );
  if (
    restartOffset <= checkpoint.textOffset ||
    windowEndOffset <= restartOffset
  ) {
    return undefined;
  }

  const windowRun = createWindowRun(
    request.run,
    request.contentStart,
    restartOffset,
    windowEndOffset
  );
  const suffixFragments = layoutTextblockTailRun(
    request, windowRun, restartFragment.rect.y,
    checkpoint.prefixEndIndex + stableWindowEndIndex,
    `layout:collect:textblock-tail:convergence-window:${lookaheadLines}`
  );

  return mergeTextblockFragmentRanges({
    first: previousWindowFragments,
    firstEndIndex: stableWindowEndIndex,
    second: suffixFragments,
    secondEndIndex: suffixFragments.length,
    third: []
  });
}

/**
 * Assembles the current fragments after a convergence probe matched a suffix.
 *
 * @param input - Tail request, checkpoint, probe fragments, match, and text delta.
 * @returns Reuse result containing shifted retained suffix fragments.
 */
function createConvergedTextblockSuffixResult(input: {
  readonly request: QuireTextblockTailReuseRequest;
  readonly checkpoint: QuireTextblockTailCheckpoint;
  readonly windowFragments: readonly QuireTextFragment[];
  readonly convergence: {
    readonly previousIndex: number;
    readonly windowIndex: number;
    readonly windowFragment: QuireTextFragment;
  };
  readonly rangeDelta: number;
  readonly lookaheadLines: number;
}): QuireTextblockTailWindowReuseResult {
  const {
    request,
    checkpoint,
    windowFragments,
    convergence,
    rangeDelta,
    lookaheadLines
  } = input;
  const previousFragments = checkpoint.sourceFragments;
  const fragments = traceTextblockTailStage(
    request,
    "layout:collect:textblock-tail:merge-converged-suffix",
    () =>
      mergeTextblockConvergedSuffixFragments({
        previousFragments,
        retainedPrefixEndIndex: checkpoint.prefixEndIndex,
        windowFragments,
        windowEndIndex: convergence.windowIndex,
        shiftedSuffixStartIndex: convergence.previousIndex,
        id: request.id,
        rangeDelta,
        dy: convergence.windowFragment.rect.y -
          previousFragments[convergence.previousIndex]!.rect.y
      })
  );

  return {
    fragments,
    outcome: "converged-suffix-hit",
    convergenceLookaheadLines: lookaheadLines
  };
}

/**
 * Orders convergence probe budgets around the last successful local-edit window.
 *
 * @param preferredLookaheadLines - Last successful convergence probe size.
 * @returns Probe budgets that preserve the 192-line safety cap.
 */
export function createQuireTextblockTailConvergenceLookaheadLineBudgets(
  preferredLookaheadLines: number | undefined
): readonly number[] {
  const preferredIndex = convergenceLookaheadLineBudgets.indexOf(
    preferredLookaheadLines ?? convergenceLookaheadLineBudgets[0]!
  );

  if (preferredIndex <= 0) {
    return convergenceLookaheadLineBudgets;
  }

  return [
    convergenceLookaheadLineBudgets[0]!,
    ...convergenceLookaheadLineBudgets.slice(preferredIndex)
  ];
}

/**
 * Reuses complete probe-window lines when convergence was not found.
 *
 * The bounded probe window is itself a correct greedy layout for every emitted
 * line except its final truncated line: future text cannot change earlier break
 * decisions, but it may still fit on the final line. Keeping those complete
 * window lines avoids redoing the probe work before falling back to suffix layout.
 *
 * @param input - Tail request, checkpoint, and already-shaped probe window.
 * @returns Retained prefix plus stable probe lines plus re-shaped suffix, or undefined.
 */
function reuseQuireTextblockWindowPrefixFallback(input: {
  readonly request: QuireTextblockTailReuseRequest;
  readonly checkpoint: QuireTextblockTailCheckpoint;
  readonly windowFragments: readonly QuireTextFragment[];
}): QuireTextblockTailWindowReuseResult | undefined {
  const { request, checkpoint, windowFragments } = input;
  const stableWindowEndIndex = fragmentRowStart(windowFragments, windowFragments.length - 1);
  const restartFragment = windowFragments[stableWindowEndIndex];
  if (restartFragment === undefined || windowFragments.length <= 1) {
    return undefined;
  }

  const restartOffset = Math.max(
    checkpoint.textOffset,
    restartFragment.range.from - request.contentStart
  );
  if (restartOffset <= checkpoint.textOffset) {
    return undefined;
  }

  const suffixRun = createWindowRun(request.run, request.contentStart, restartOffset);
  const suffixFragments = layoutTextblockTailRun(
    request, suffixRun, restartFragment.rect.y,
    checkpoint.prefixEndIndex + stableWindowEndIndex,
    "layout:collect:textblock-tail:fallback-suffix"
  );

  return {
    fragments: mergeTextblockFragmentRanges({
      first: checkpoint.sourceFragments,
      firstEndIndex: checkpoint.prefixEndIndex,
      second: windowFragments,
      secondEndIndex: stableWindowEndIndex,
      third: suffixFragments
    }),
    outcome: "suffix-hit"
  };
}

/**
 * Emits a diagnostic tail-reuse outcome when a caller requested it.
 *
 * @param request - Tail reuse request that may own a diagnostic callback.
 * @param outcome - Reuse outcome to report.
 * @returns Nothing.
 */
function recordTextblockTailReuseOutcome(
  request: QuireTextblockTailReuseRequest,
  outcome: QuireTextblockTailReuseOutcome
): void {
  request.onReuseOutcome?.(outcome);
}

/**
 * Measures one retained-tail stage when layout tracing is enabled.
 *
 * @param request - Tail reuse request carrying the optional trace sink.
 * @param name - Stable stage name to emit.
 * @param run - Work to measure.
 * @returns The measured work result.
 */
function traceTextblockTailStage<Result>(
  request: QuireTextblockTailReuseRequest,
  name: string,
  run: () => Result
): Result {
  const trace = request.options.trace;
  if (trace === undefined) {
    return run();
  }

  const startedAt = globalThis.performance?.now() ?? Date.now();
  try {
    return run();
  } finally {
    const endedAt = globalThis.performance?.now() ?? Date.now();
    trace({ name, startedAt, endedAt, durationMs: endedAt - startedAt });
  }
}

/**
 * Checks whether tail reuse should keep the retained prefix's native-metric path.
 *
 * A long plain textblock may have been laid out without full-run shaping. When a
 * local edit reshapes only a short suffix, the suffix must not re-enable shaping
 * just because it is short; otherwise cached and uncached layouts disagree.
 *
 * @param request - Tail reuse request carrying retained fragments and measurer.
 * @returns Whether suffix/window layout should force native grapheme metrics.
 */
function shouldForceTailNativeMetricLayout(
  request: QuireTextblockTailReuseRequest
): boolean {
  if (request.options.textMeasurer.shapeRun === undefined) {
    return false;
  }

  return request.previous.usesNativeMetricLayout ??
    areQuireTextblockTailFragmentsNativeMetricOnly(request.previous.fragments);
}

/**
 * Checks whether retained textblock fragments came from native metric layout.
 *
 * @param fragments - Retained fragments to classify.
 * @returns Whether the non-empty fragment set has no shaped glyph metadata.
 */
export function areQuireTextblockTailFragmentsNativeMetricOnly(
  fragments: readonly QuireTextFragment[]
): boolean {
  if (fragments.length === 0) {
    return false;
  }

  for (const fragment of fragments) {
    if (fragment.shapedRun !== undefined) {
      return false;
    }
  }

  return true;
}

/**
 * Creates a bounded current run for convergence probing.
 *
 * @param run - Current full inline run.
 * @param contentStart - Absolute document position at block content start.
 * @param textOffset - Text offset where the probe starts.
 * @param endOffset - Probe end, defaulting to the end of the run.
 * @returns Inline run representing the bounded probe window.
 */
function createWindowRun(
  run: QuireInlineTextRun,
  contentStart: number,
  textOffset: number,
  endOffset = run.text.length
): QuireInlineTextRun {
  return {
    ...run,
    text: run.text.slice(textOffset, endOffset),
    range: { from: contentStart + textOffset, to: contentStart + endOffset }
  };
}
