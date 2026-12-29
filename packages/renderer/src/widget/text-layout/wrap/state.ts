import { resolveQuireTextLineSlots } from "../row-slots";
import type { QuireTextLayoutOptions, QuireTextAnchor, QuireTextLineEnding } from "../types";
import type { RunGrapheme } from "../units";
import type { LineRun, LineSlotRun, TextWrapState } from "./types";
import { addPunctuationRoom, emptyPunctuationRoom, resolvePunctuationReduction } from "./punctuation";
import { appendCharacterGrid, createCharacterGridMeter } from "../character-grid/meter";

/**
 * Owns occupied line slots independently of text measurement and tab semantics.
 * @param options - Fixed wrap width, physical row slots and paragraph direction.
 * @returns Mutable source-order row packing authority.
 */
export function createTextWrapState(
  options: Pick<QuireTextLayoutOptions, "maxWidth" | "lineSlots" | "baseDirection"> & { readonly characterGrid?: boolean; readonly punctuation?: LineSlotRun["punctuation"] }
): TextWrapState {
  const { maxWidth, lineSlots, baseDirection } = options;
  const lines: LineRun[] = [];
  let current: RunGrapheme[] = [];
  let occupiedSlots: Array<LineSlotRun & { graphemes: RunGrapheme[]; hasWidthGroup?: boolean; hangingEnd?: RunGrapheme }> = [];
  let lineIndex = 0;
  let slots = resolveQuireTextLineSlots(lineIndex, maxWidth, lineSlots, baseDirection);
  let slotIndex = 0;
  let width = 0;
  let room = emptyPunctuationRoom;
  let grid = options.characterGrid ? createCharacterGridMeter() : undefined;
  const state: TextWrapState = {
    lines,
    /** @returns Current physical line slot after directional progression. */
    get slot() { return slots[slotIndex]!; },
    /** @returns Advance already occupied in the current slot. */
    get width() { return width; },
    /** @returns Whether nothing follows the current slot on its row. */
    get endsRow() {
      const slot = slots[slotIndex];
      return slot !== undefined && slotIndex === slots.length - 1 && slot.x + slot.width >= maxWidth - 1e-6;
    },
    fallback: { run: 0, offset: 0 },
    /** @param graphemes - Candidate group. @returns Reduction the slot may take with the group added. */
    reducible(graphemes) {
      return options.punctuation === undefined ? 0 : resolvePunctuationReduction(addPunctuationRoom(room, graphemes, options.punctuation));
    },
    /** @param grapheme - Final appended grapheme; the overfull width forces the next group onto a new row. */
    hang(grapheme) {
      const occupied = occupiedSlots.at(-1);
      if (occupied?.graphemes.at(-1) === grapheme) occupied.hangingEnd = grapheme;
    },
    /** @param ending - Source termination reason. */
    flush(ending: QuireTextLineEnding = "wrap") {
      lines.push({ ...makeRun(current, occupiedSlots, state.fallback), ending });
      current = [];
      occupiedSlots = [];
      lineIndex++;
      slots = resolveQuireTextLineSlots(lineIndex, maxWidth, lineSlots, baseDirection);
      slotIndex = 0;
      width = 0;
      room = emptyPunctuationRoom;
      if (grid) grid = createCharacterGridMeter();
    },
    /**
     * Declared blocked rows still consume a row. The fallback guarantees
     * progress; indivisible overflow is allowed only at the start of an open row.
     * @param required - Advance that must fit in one slot.
     * @param allowOverflow - Whether an overlong indivisible unit may overflow.
     * @param leadingSpacing - Candidate gap dropped at a physical slot's beginning.
     * @param graphemes - Optional measured candidate for stateful cell rounding.
     */
    seek(required, allowOverflow, leadingSpacing = 0, graphemes) {
      while (true) {
        const slot = slots[slotIndex];
        if (slot === undefined) { state.flush(); continue; }
        const candidate = grid && graphemes ? { ...grid } : undefined;
        const advance = candidate ? appendCharacterGrid(candidate, graphemes!)
          : required - (width === 0 ? leadingSpacing : 0);
        if (advance <= slot.width - width + (candidate ? candidate.tolerance + 1e-9 : 1e-6) || advance === 0) return;
        // A declared row that no exclusion narrows is as open as a fallback row.
        const openRow = lineSlots === undefined || lineIndex >= lineSlots.length
          || slots.length === 1 && slot.x <= 1e-6 && slot.x + slot.width >= maxWidth - 1e-6;
        if (allowOverflow && width === 0 && openRow) return;
        // Choose the nearest feasible natural break. Once the line needs
        // compression, adding another group only increases the adjustment.
        if (options.punctuation && graphemes && width <= slot.width && advance <= slot.width - width
          + state.reducible(graphemes) + 1e-6) return;
        slotIndex++;
        width = 0;
        room = emptyPunctuationRoom;
        if (grid) grid = createCharacterGridMeter();
      }
    },
    /** @param graphemes - Source-order graphemes. @param advance - Measured occupied width. */
    append(graphemes, advance) {
      const slot = slots[slotIndex];
      if (slot === undefined) throw new RangeError("Text wrapping attempted to append without an active slot.");
      let occupied = occupiedSlots.at(-1);
      if (occupied?.slot !== slot) {
        occupied = { slot, graphemes: [], ...(options.punctuation ? { punctuation: options.punctuation } : {}) };
        occupiedSlots.push(occupied);
      }
      if (graphemes[0]?.inlineFit) occupied.hasWidthGroup = true;
      for (const grapheme of graphemes) {
        current.push(grapheme);
        occupied.graphemes.push(grapheme);
      }
      if (options.punctuation) room = addPunctuationRoom(room, graphemes, options.punctuation);
      width += grid ? appendCharacterGrid(grid, graphemes)
        : advance - (width === 0 ? graphemes[0]?.spacingBefore ?? 0 : 0);
    }
  };
  return state;
}

/**
 * Derives row anchors from source graphemes, retaining an empty-row fallback.
 * @param graphemes - Occupied graphemes on the row.
 * @param slotRuns - Exact occupied row slots.
 * @param fallback - Anchor for an empty source row.
 * @returns Source row with anchors independent of its termination reason.
 */
function makeRun(
  graphemes: readonly RunGrapheme[], slotRuns: readonly LineSlotRun[], fallback: QuireTextAnchor
): Omit<LineRun, "ending"> {
  if (graphemes.length === 0) return { graphemes, slotRuns, start: fallback, end: fallback };
  const first = graphemes[0]!, last = graphemes.at(-1)!;
  return {
    graphemes, slotRuns,
    start: { run: first.run, offset: first.offset },
    end: { run: last.run, offset: last.offset + last.text.length }
  };
}
