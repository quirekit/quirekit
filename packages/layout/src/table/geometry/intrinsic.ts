import { describeQuireLineBreakSegment, isQuireHardBreakSegment, type QuireInlineTextRun } from "../../inline";
import { segmentQuireTextGraphemes, type QuireTextFragment, type QuireTextMeasurer } from "../../text";
import { createQuireTableGridCellConstraints } from "./tracks";
import type { QuireTableCellInlineMetrics, QuireTableLayoutInput } from "../types";
import { collectQuireTableAutoFitColumns, measureQuireTableAutoFitColumns } from "../grid/columns";
import { sumWidths } from "../grid/distribute";

/**
 * Inline size cell content is collected at to learn its unwrapped width.
 * It also stands for unlimited room, because a sum of shares cannot use infinity.
 */
export const quireTableIntrinsicInlineSize = 1_000_000;

/** Keeps a word from wrapping when its column is exactly as wide as the word. */
const roundingAllowance = 0.05;

/** Cell content collected at the intrinsic inline size. */
export interface QuireTableIntrinsicBlock {
  /** Logical inline runs. */
  readonly textRuns?: readonly QuireInlineTextRun[] | undefined;
  /** Shaped fragments, which know tracking, tabs and inline objects. */
  readonly textFragments?: readonly QuireTextFragment[] | undefined;
  /** Width left to the text between the paragraph indents. */
  readonly inlineContentWidth?: number | undefined;
  /** Nested blocks in source order. */
  readonly children?: readonly QuireTableIntrinsicBlock[] | undefined;
}

/**
 * Measures the narrowest and the unwrapped width of cell content.
 *
 * @param blocks - Cell blocks collected at `quireTableIntrinsicInlineSize`.
 * @param textMeasurer - Active shared text measurement authority.
 * @param measureNested - Measures a block that is a nested table; undefined for any other block.
 * @returns Content widths including paragraph indents.
 */
export function measureQuireTableIntrinsicContent<Block extends QuireTableIntrinsicBlock>(
  blocks: readonly Block[],
  textMeasurer: QuireTextMeasurer,
  measureNested: (block: Block) => QuireTableCellInlineMetrics | undefined = () => undefined
): QuireTableCellInlineMetrics {
  let minContentWidth = 0;
  let maxContentWidth = 0;
  for (const block of blocks) {
    const nested = measureNested(block);
    const own = nested ?? measureTextblock(block, textMeasurer);
    const inner = nested !== undefined || !block.children?.length ? own
      : measureQuireTableIntrinsicContent(block.children as readonly Block[], textMeasurer, measureNested);
    minContentWidth = Math.max(minContentWidth, own.minContentWidth, inner.minContentWidth);
    maxContentWidth = Math.max(maxContentWidth, own.maxContentWidth, inner.maxContentWidth);
  }
  return { minContentWidth, maxContentWidth };
}

/**
 * Measures what a table nested in a cell asks of that cell.
 *
 * @param input - Nested table with the metrics of its own cells.
 * @returns Least and natural width of the nested table.
 */
export function measureQuireTableIntrinsicWidth(
  input: Pick<QuireTableLayoutInput, "source" | "constraints" | "cellInlineMetrics">
): QuireTableCellInlineMetrics {
  const { preferredWidth, layoutMode, columns } = input.source;
  const grid = columns.map(column => column.width?.unit === "px" ? column.width.value : null);
  const declared = preferredWidth?.unit === "px" && (preferredWidth.value ?? 0) > 0 ? preferredWidth.value : null;
  if (layoutMode !== "auto-fit") {
    // A fixed table shrinks with its cell.
    return { minContentWidth: 0, maxContentWidth: declared ?? sumWidths(grid.map(width => width ?? 0)) };
  }
  const { minWidth, naturalWidth } = measureQuireTableAutoFitColumns(
    collectQuireTableAutoFitColumns(createQuireTableGridCellConstraints(input, 0), grid),
    quireTableIntrinsicInlineSize
  );
  return { minContentWidth: minWidth, maxContentWidth: Math.max(minWidth, declared ?? naturalWidth) };
}

/**
 * Measures the text of one block.
 *
 * @param block - Block to measure.
 * @param textMeasurer - Active shared text measurement authority.
 * @returns Content widths; zero for an empty paragraph, whose indents widen no column.
 */
function measureTextblock(block: QuireTableIntrinsicBlock, textMeasurer: QuireTextMeasurer): QuireTableCellInlineMetrics {
  const runs = block.textRuns ?? [];
  if (runs.length === 0) return { minContentWidth: 0, maxContentWidth: 0 };
  const breaks: number[] = [];
  let min = 0;
  let max = 0;
  let word = 0;
  let line = 0;
  const endWord = (): void => { min = Math.max(min, word); word = 0; };
  for (const run of runs) {
    if (run.replacement !== undefined) {
      endWord();
      min = Math.max(min, run.replacement.inlineSize);
      line += run.replacement.inlineSize;
      continue;
    }
    let offset = 0;
    for (const segment of segmentQuireTextGraphemes(run.text)) {
      offset += segment.length;
      if (isQuireHardBreakSegment(segment)) {
        breaks.push(run.range.from + offset);
        endWord();
        max = Math.max(max, line);
        line = 0;
        continue;
      }
      const info = describeQuireLineBreakSegment(segment);
      const width = textMeasurer.measureText(segment, run.font).width * (run.horizontalScale ?? 1) + (run.letterSpacing ?? 0);
      line += width;
      if (info.kind === "space" && !info.nonBreakingGlue) endWord();
      else if (info.kind === "grapheme") { endWord(); min = Math.max(min, width); }
      else { word += width; if (info.breakAfter) endWord(); }
    }
  }
  endWord();
  const indents = block.inlineContentWidth === undefined ? 0
    : Math.max(0, quireTableIntrinsicInlineSize - block.inlineContentWidth);
  const unwrapped = readFragmentExtent(block.textFragments ?? [], breaks) ?? Math.max(max, line);
  return {
    minContentWidth: min + indents + roundingAllowance,
    maxContentWidth: Math.max(min, unwrapped) + indents + roundingAllowance
  };
}

/**
 * Reads the widest shaped line, without the list marker standing in the indent.
 *
 * @param fragments - Shaped fragments of one block.
 * @param breaks - Source positions after each hard break, ascending.
 * @returns Widest line, or null when nothing was shaped.
 */
function readFragmentExtent(fragments: readonly QuireTextFragment[], breaks: readonly number[]): number | null {
  const lines = new Map<number, { left: number; right: number }>();
  for (const { range, rect } of fragments) {
    if (range.from === range.to) continue;
    const line = breaks.filter(at => at <= range.from).length;
    const extent = lines.get(line);
    const right = rect.x + rect.width;
    lines.set(line, extent === undefined ? { left: rect.x, right }
      : { left: Math.min(extent.left, rect.x), right: Math.max(extent.right, right) });
  }
  return lines.size === 0 ? null : Math.max(...[...lines.values()].map(({ left, right }) => right - left));
}
