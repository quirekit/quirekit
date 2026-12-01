import type { QuireDocumentRange, QuireRect } from "@quirekit/renderer";
import type { QuireTextFragment } from "../../text";

/** Source-flow box read when placing a page's body: its geometry, lines and nested blocks. */
export interface QuireBodyPlacementBox {
  /** Document range of the box. */
  readonly range: QuireDocumentRange;
  /** Source-flow rectangle, including the block's after spacing. */
  readonly rect: QuireRect;
  /** Line fragments of a paragraph box. */
  readonly textFragments?: readonly QuireTextFragment[] | undefined;
  /** Nested blocks of a structural container. */
  readonly children?: readonly QuireBodyPlacementBox[] | undefined;
}

/** Downward shift of one justified top-level block and the blocks after it on its page. */
export interface QuireProjectionBlockShift {
  /** Document position where the block starts. */
  readonly from: number;
  /** Shift added to the page's translation, in CSS pixels. */
  readonly dy: number;
}

/** Vertical placement of one page's body content for its section's alignment. */
export interface QuirePageVerticalShift {
  /** Shift of the whole body, in CSS pixels. */
  readonly dy: number;
  /** Additional per-block shifts of a justified page. */
  readonly blocks?: readonly QuireProjectionBlockShift[] | undefined;
}

/** Line numbering rule of one section. */
export interface QuireLineNumberingRule {
  /** Interval between shown numbers: a number shows only when it is a multiple of it. */
  readonly countBy: number;
  /** Offset added to the line count: the first counted line shows `start + 1`. */
  readonly start: number;
  /** Gap between a number's end and its column's start, in CSS pixels. */
  readonly distance: number;
  /** When counting starts again: on each page, each section, or never. */
  readonly restart: "page" | "section" | "continuous";
}

/** One page or column region receiving line numbers. */
export interface QuireLineNumberRegion {
  /** Physical page index. */
  readonly pageIndex: number;
  /** Left edge of the column in document coordinates. */
  readonly columnLeft: number;
  /** Translation from source flow to the page. */
  readonly dy: number;
  /** Source-flow band of the region. */
  readonly sourceTop: number;
  /** Exclusive bottom of the source-flow band. */
  readonly sourceBottom: number;
  /** Justified block shifts of the region's page. */
  readonly blockShifts?: readonly QuireProjectionBlockShift[] | undefined;
}

/** Line count left at the end of a section, read by the next section. */
export interface QuireLineNumberCarry {
  /** Lines counted since the last restart. */
  readonly count: number;
  /** Physical page of the last counted line, or -1. */
  readonly pageIndex: number;
  /** Whether the section showed line numbers; a section without them ends the count. */
  readonly numbered: boolean;
}

/** Inputs of one section's line numbers. */
export interface QuireLineNumberPlanInput<Box extends QuireBodyPlacementBox> {
  /** Top-level source-flow boxes of the section. */
  readonly boxes: readonly Box[];
  /** Page and column regions of the section, in physical order. */
  readonly regions: readonly QuireLineNumberRegion[];
  /** Section rule; null removes numbers and ends any continued count. */
  readonly rule: QuireLineNumberingRule | null;
  /** Reports a block whose content is never numbered nor entered, such as a table. */
  readonly isOpaque: (box: Box) => boolean;
  /** Reports whether a paragraph box's lines are counted. */
  readonly counts: (box: Box) => boolean;
  /** Number font. */
  readonly font: string;
  /** Number color. */
  readonly color: string;
  /** Measures number widths. */
  readonly measureWidth: (text: string, font: string) => number;
  /** Count state left by the previous section, if any. */
  readonly carry: QuireLineNumberCarry | undefined;
}

/** Line numbers of one section and the count state it leaves. */
export interface QuireLineNumberPlan {
  /** Numbers to paint, keyed by physical page index. */
  readonly pages: ReadonlyMap<number, readonly import("../types").QuirePageLineNumber[]>;
  /** Count state for the next section. */
  readonly carry: QuireLineNumberCarry;
}
