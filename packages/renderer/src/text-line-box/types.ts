/** Baseline-relative vertical extents of a line's content. */
export interface TextLineBoxExtents {
  /** Extent above the baseline, including half of the font's line gap. */ readonly ascent: number;
  /** Extent below the baseline, including half of the font's line gap. */ readonly descent: number;
}

/** Paragraph line-spacing rule in the units of the extents. */
export interface TextLineBoxPolicy {
  /** Multiple of the text's natural height, physical minimum, or fixed advance. */ readonly mode: "multiple" | "at-least" | "exact";
  /** Positive multiple or physical height, according to the mode. */ readonly value: number;
  /** Fixed baseline as a fraction of an exact line box; absent keeps metric-based alignment. */ readonly exactBaselineRatio?: number | undefined;
  /** Line pitch of the document grid the line sits on; absent off the grid. An exact advance ignores it. */ readonly gridPitch?: number | undefined;
}

/** Resolved line advance and baseline position. */
export interface TextLineBox extends TextLineBoxExtents {
  /** Advance to the next line; ascent plus descent. */ readonly height: number;
}
