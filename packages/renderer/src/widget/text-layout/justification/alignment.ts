import { settleWidthGroups } from "../width-group";
import type { ShapedRunData } from "../shaping";
import type { QuireTextLayoutOptions } from "../types";
import type { LineRun, LineSlotRun } from "../wrap";
import { canDistributeGrapheme, expandSlotAdvances } from "./spacing";
import { fitPunctuationAdvances } from "../wrap/punctuation";
import { applyAutomaticSpacing } from "../auto-spacing/boundaries";
import type { TextSlotAlignment } from "./types";

/**
 * Aligns a naturally wrapped slot before paint, caret and hit geometry are built.
 * @param options - Shared paragraph policy, already projected from document semantics.
 * @param line - Wrapped source line; pagination never reclassifies its ending.
 * @param slot - Available physical slot and source graphemes.
 * @param advances - Mutable copy of natural advances, not the cached shaping product.
 * @param shaped - Immutable shaping data used to protect required clusters.
 * @returns Shared physical placement and independently positioned cluster deltas.
 */
export function resolveTextSlotAlignment(
  options: QuireTextLayoutOptions,
  line: LineRun,
  slot: LineSlotRun,
  advances: number[],
  shaped: ReadonlyMap<number, ShapedRunData>
): TextSlotAlignment {
  const { alignment } = options;
  const singleSlot = line.slotRuns.length === 1;
  // Distribute owns every line, including paragraph ends and Shift+Enter. The
  // soft-break compatibility switch belongs exclusively to ordinary justification.
  const expand = singleSlot && (alignment === "distribute" || (alignment === "justify"
    && line.ending !== "paragraph-end"
    && (line.ending !== "soft-break" || options.justifySoftBreaks !== false)));
  const spacing = slot.graphemes[0]?.naturalAdvance === undefined
    ? applyAutomaticSpacing(slot.graphemes, advances) : new Map<number, number>();
  if (slot.hasWidthGroup) settleWidthGroups(slot.graphemes, advances, slot.slot.width, spacing);
  if (slot.punctuation) fitPunctuationAdvances(slot, advances, spacing);
  const hanging = slot.hangingEnd !== undefined && slot.graphemes.at(-1) === slot.hangingEnd;
  if (hanging) {
    // Everything before a hanging mark fills the slot whatever the alignment;
    // the mark itself stays past the end at its natural advance.
    const body = advances.slice(0, -1);
    const expanded = expandSlotAdvances(slot.graphemes.slice(0, -1), body, slot.slot.width, shaped, "justify");
    body.forEach((advance, index) => { advances[index] = advance; });
    for (const [index, delta] of expanded) spacing.set(index, (spacing.get(index) ?? 0) + delta);
  } else if (expand) {
    const expanded = expandSlotAdvances(slot.graphemes, advances, slot.slot.width, shaped, alignment);
    for (const [index, delta] of expanded) spacing.set(index, (spacing.get(index) ?? 0) + delta);
  }
  const width = advances.reduce((sum, advance) => sum + advance, 0);
  const direction = options.baseDirection ?? "auto";
  const level = slot.graphemes.find(grapheme => grapheme.level !== undefined)?.level;
  const rtl = direction === "rtl" || (direction === "auto" && level !== undefined && level % 2 === 1);
  const hang = (alignment === "center" || alignment === "end") && !rtl && options.lineFit?.hangTrailingSpaces
    && line.slotRuns.at(-1) === slot ? trailingSpaceAdvance(slot, advances) : 0;
  const remaining = Number.isFinite(slot.slot.width) ? Math.max(slot.slot.width - width + hang, 0) : 0;
  const only = slot.graphemes.length === 1 ? slot.graphemes[0] : undefined;
  const centerSingle = alignment === "distribute" && singleSlot && only !== undefined
    && only.text !== " " && canDistributeGrapheme(only);
  let x = slot.slot.x;
  if (alignment === "center" || centerSingle) {
    x += remaining / 2;
  } else if (alignment !== undefined) {
    if (alignment === "end" ? !rtl : rtl) x += remaining;
  }
  return { x, width, spacing };
}

/**
 * Measures the plain spaces ending a slot, which hang past the line end instead of being aligned.
 * @param slot - Slot whose last graphemes may be spaces.
 * @param advances - Final advances of the slot graphemes.
 * @returns Combined advance of the trailing spaces.
 */
function trailingSpaceAdvance(slot: LineSlotRun, advances: readonly number[]): number {
  let total = 0;
  for (let index = slot.graphemes.length - 1; index >= 0; index--) {
    const grapheme = slot.graphemes[index]!;
    if (grapheme.inlineFit || grapheme.text !== " " || grapheme.replacementInlineSize !== undefined) break;
    total += advances[index] ?? 0;
  }
  return total;
}
