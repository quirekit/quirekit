import { parseQuireFontPixelSize } from "../../../core/font/size";
import { canHangSpace } from "../graphemes";
import type { BreakUnit, RunGrapheme } from "../units";
import type { LineSlotRun } from "./types";

/** Horizontally set ideographic punctuation whose ink occupies the leading half. */
const trailingBearing = new Set(["、", "。", "，"]);

/**
 * Records the available trailing side bearing once, using real shaped advances.
 * Explicit tabs, objects and RTL text retain their independent placement.
 * @param units - Original source units in logical order.
 * @param measure - Cached natural advance of a unit in CSS pixels.
 * @returns Capacity by source grapheme, absent when no adjustment is possible.
 */
export function collectPunctuationCapacity(units: readonly BreakUnit[], measure: (index: number) => number):
ReadonlyMap<RunGrapheme, number> | undefined {
  const capacity = new Map<RunGrapheme, number>();
  for (const [index, unit] of units.entries()) {
    const first = unit.graphemes[0]!;
    if (unit.text === "\t" || first.replacementInlineSize !== undefined || (first.level ?? 0) % 2) return undefined;
    // A bearing already removed by adjacent-mark compression cannot yield again.
    if (!first.inlineFit && unit.graphemes.length === 1 && trailingBearing.has(unit.text) && !((units[index + 1]?.graphemes[0]?.spacingBefore ?? 0) < 0)) {
      const em = parseQuireFontPixelSize(first.font);
      const width = measure(index) - (first.spacingBefore ?? 0);
      // A fallback or proportional glyph may already have a trimmed bearing.
      // Admit only a measured em cell, allowing browser subpixel rounding.
      if (em !== null && Math.abs(width - em * (first.horizontalScale ?? 1)) <= 1 / 64) {
        capacity.set(first, width / 2);
      }
    }
  }
  return capacity.size ? capacity : undefined;
}

/** Share of one character cell that a whole line may take from its marks; Word breaks a line needing 0.6 or more. */
const lineReductionLimit = 0.59;

/** Reduction one line can take from its full-width marks. */
export interface PunctuationRoom {
  /** Sum of the marks' own trailing halves in CSS pixels. */
  readonly halves: number;
  /** Widest character cell among those marks in CSS pixels. */
  readonly cell: number;
}

/** Room of a line without compressible marks. */
export const emptyPunctuationRoom: PunctuationRoom = { halves: 0, cell: 0 };

/**
 * Adds the marks of one source group to a line's room.
 * @param room - Room collected on the line so far.
 * @param graphemes - Original source group.
 * @param capacity - Measured bearings by grapheme.
 * @returns Room including the group.
 */
export function addPunctuationRoom(
  room: PunctuationRoom, graphemes: readonly RunGrapheme[], capacity: ReadonlyMap<RunGrapheme, number>
): PunctuationRoom {
  let { halves, cell } = room;
  for (const grapheme of graphemes) {
    const half = capacity.get(grapheme);
    if (half === undefined) continue;
    halves += half;
    cell = Math.max(cell, half * 2);
  }
  return halves === room.halves ? room : { halves, cell };
}

/** @param room - Marks collected on one line. @returns Largest reduction the line may take, in CSS pixels. */
export function resolvePunctuationReduction(room: PunctuationRoom): number {
  return Math.min(room.halves, room.cell * lineReductionLimit);
}

/**
 * Distributes only the physical slot's deficit over elastic bearings. Paint
 * origins, cluster advances and caret stops consequently share the same shift.
 * A mark hanging past the slot takes no room and gives none.
 * @param slot - Source glyphs and their measured fitting capacity.
 * @param advances - Layout-only advance copy, including automatic spacing.
 * @param spacing - Per-cluster advance deltas for independently positioned paint.
 */
export function fitPunctuationAdvances(slot: LineSlotRun, advances: number[], spacing: Map<number, number>): void {
  let end = slot.hangingEnd !== undefined && slot.graphemes.at(-1) === slot.hangingEnd ? advances.length - 1 : advances.length;
  while (end > 0 && canHangSpace(slot.graphemes[end - 1]!)) end--;
  let width = 0, available = 0;
  for (let i = 0; i < end; i++) {
    width += advances[i]!;
    available += slot.punctuation!.get(slot.graphemes[i]!) ?? 0;
  }
  if (width <= slot.slot.width || available === 0) return;
  const fraction = Math.min(1, (width - slot.slot.width) / available);
  for (let i = 0; i < end; i++) {
    const reduction = (slot.punctuation!.get(slot.graphemes[i]!) ?? 0) * fraction;
    if (reduction === 0) continue;
    advances[i] = advances[i]! - reduction;
    spacing.set(i, (spacing.get(i) ?? 0) - reduction);
  }
}
