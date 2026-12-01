import type { QuireTextFragment } from "../../text";
import type { QuirePageFragment, QuirePageLineNumber } from "../types";
import { readQuireBlockShift } from "./vertical-alignment";
import type { QuireBodyPlacementBox, QuireLineNumberPlan, QuireLineNumberPlanInput } from "./types";

/** One counted body line in source-flow coordinates. */
interface CountedLine {
  /** Line top, which decides its region. */
  readonly top: number;
  /** Line height. */
  readonly height: number;
  /** Baseline most of the line's fragments share. */
  readonly baseline: number;
  /** Start position of the paragraph, which selects a justified block shift. */
  readonly position: number;
}

/**
 * Numbers the counted body lines of one section and places each number in the margin of its page or column.
 *
 * Counting follows document order: a new page restarts a `page` count, the section start restarts a
 * `section` count, and a previous section without numbers ends any count. Each number's end sits the
 * rule's distance before its column, on its line's baseline, moved with the line's justified shift.
 *
 * @param input - Section boxes, regions and rule.
 * @returns Numbers per page and the count state left for the next section.
 */
export function planQuireLineNumbers<Box extends QuireBodyPlacementBox>(input: QuireLineNumberPlanInput<Box>): QuireLineNumberPlan {
  const pages = new Map<number, QuirePageLineNumber[]>();
  const rule = input.rule;
  if (rule === null) return { pages, carry: { count: 0, pageIndex: -1, numbered: false } };
  const carried = input.carry?.numbered === true && rule.restart !== "section";
  let count = carried ? input.carry!.count : 0;
  let pageIndex = carried ? input.carry!.pageIndex : -1;
  let regionIndex = 0;
  for (const line of collectCountedLines(input.boxes, input)) {
    // Lines and regions both follow source-flow order; a line outside every band is skipped.
    let owner = regionIndex;
    while (owner < input.regions.length && !(line.top >= input.regions[owner]!.sourceTop && line.top < input.regions[owner]!.sourceBottom)) owner += 1;
    const region = input.regions[owner];
    if (region === undefined) continue;
    regionIndex = owner;
    if (rule.restart === "page" && region.pageIndex !== pageIndex) count = 0;
    pageIndex = region.pageIndex;
    count += 1;
    const shown = rule.start + count;
    if (shown % rule.countBy !== 0) continue;
    const text = String(shown);
    const width = input.measureWidth(text, input.font);
    const dy = region.dy + readQuireBlockShift(region.blockShifts, line.position);
    const x = region.columnLeft - rule.distance - width;
    const entries = pages.get(pageIndex) ?? [];
    entries.push({ text, font: input.font, color: input.color, origin: { x, y: line.baseline + dy }, rect: { x, y: line.top + dy, width, height: line.height } });
    pages.set(pageIndex, entries);
  }
  return { pages, carry: { count, pageIndex, numbered: true } };
}

/**
 * Places line numbers on the pages of a projected document.
 *
 * @param document - Projected document.
 * @param plan - Numbers keyed by physical page index.
 * @returns The document itself when no page has numbers, otherwise a copy whose pages carry them.
 */
export function attachQuirePageLineNumbers<Document extends { readonly pages: readonly QuirePageFragment[] }>(document: Document, plan: QuireLineNumberPlan): Document {
  if (plan.pages.size === 0) return document;
  return { ...document, pages: document.pages.map(page => {
    const lineNumbers = plan.pages.get(page.pageIndex);
    return lineNumbers === undefined ? page : { ...page, lineNumbers };
  }) };
}

/**
 * Collects the lines of counted paragraphs in document order, entering containers and skipping opaque blocks.
 *
 * @param boxes - Source-flow boxes.
 * @param input - Block predicates.
 * @returns Counted lines.
 */
function collectCountedLines<Box extends QuireBodyPlacementBox>(boxes: readonly Box[], input: QuireLineNumberPlanInput<Box>): CountedLine[] {
  const lines: CountedLine[] = [];
  for (const box of boxes) {
    if (input.isOpaque(box)) continue;
    if (box.children !== undefined && box.children.length > 0 && box.textFragments === undefined) lines.push(...collectCountedLines(box.children as readonly Box[], input));
    else if (box.textFragments !== undefined && input.counts(box)) lines.push(...groupLines(box.textFragments).map(line => ({ ...line, position: box.range.from })));
  }
  return lines;
}

/**
 * Groups a paragraph's fragments into lines by their shared line top.
 *
 * @param fragments - Fragments in visual order.
 * @returns One entry per line, with the baseline most of its fragments share.
 */
function groupLines(fragments: readonly QuireTextFragment[]): Omit<CountedLine, "position">[] {
  const lines: { top: number; height: number; baselines: Map<number, number> }[] = [];
  for (const fragment of fragments) {
    let line = lines.find(candidate => Math.abs(candidate.top - fragment.rect.y) < 0.5);
    if (line === undefined) lines.push(line = { top: fragment.rect.y, height: fragment.lineHeight, baselines: new Map() });
    line.baselines.set(fragment.baseline, (line.baselines.get(fragment.baseline) ?? 0) + 1);
  }
  return lines.map(({ top, height, baselines }) => ({ top, height, baseline: [...baselines].reduce((best, entry) => entry[1] > best[1] ? entry : best)[0] }));
}
