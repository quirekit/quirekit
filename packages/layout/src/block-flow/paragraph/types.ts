import type { QuireTextLayoutOptions, QuireTextTabs } from "@quirekit/renderer";
import type { QuireInlineLayoutOptions } from "../../inline/types";
import type { QuireBlockFrameSpec } from "../frame/types";
import type { QuireBlockPaginationPolicy, QuireBlockSpacingContext } from "../types";

/** Line grid that snaps paragraph lines to a fixed pitch. */
export interface QuireLineGrid {
  /** Line pitch in CSS pixels. */
  readonly linePitch: number;
  /** Stable identity for measurement caches. */
  readonly signature: string;
}

/** Logical paragraph alignment. */
export type QuireParagraphAlignment = "start" | "center" | "end" | "justify" | "distribute";

/** Paragraph border side in CSS pixels. */
export interface QuireParagraphBorder {
  /** Border style token understood by the renderer. */
  readonly style: string;
  /** Stroke color; omitted for automatic color. */
  readonly strokeStyle?: string | undefined;
  /** Line width. */
  readonly lineWidth: number;
  /** Distance from paragraph content. */
  readonly space: number;
}

/** Effective paragraph formatting in layout terms. */
export interface QuireParagraphFormatting extends Pick<QuireTextLayoutOptions, "autoSpacing" | "avoidPunctuationBreaks" | "lineFit">,
  Pick<QuireInlineLayoutOptions, "fontLineExtents"> {
  /** Explicit logical tab stops in CSS pixels; absent for ordinary text flow. */
  readonly tabs?: QuireTextTabs | undefined;
  /** Model-owned effective formatting passed back to the model. */
  readonly token: unknown;
  /** Stable identity of every layout-affecting field. */
  readonly signature: string;
  /** Indentation token resolved by `resolveIndentation`. */
  readonly indentation: unknown;
  /** Logical alignment, or null for start. */
  readonly alignment: QuireParagraphAlignment | null;
  /** Explicit base direction, or null to infer. */
  readonly direction: "ltr" | "rtl" | null;
  /** Line-grid snapping, or null to inherit participation. */
  readonly snapToGrid: boolean | null;
  /** Line spacing in lines (`multiple`) or CSS pixels, or null for single spacing. */
  readonly lineSpacing: {
    /** Rule used to compute the line advance. */
    readonly mode: "exact" | "at-least" | "multiple";
    /** Multiplier or physical height in CSS pixels. */
    readonly value: number;
    /** Baseline fraction used only for exact line boxes. */
    readonly exactBaselineRatio?: number | undefined;
  } | null;
  /** Whether line metrics come from measured glyphs rather than the inherited strut. */
  readonly naturalLineMetrics: boolean;
  /** Block pagination policy. */
  readonly pagination: QuireBlockPaginationPolicy;
  /** Paragraph-mark typography with the font size in CSS pixels, or null when absent. */
  readonly markTypography: {
    readonly bold: boolean | null; readonly italic: boolean | null; readonly fontSize: number | null;
    readonly fontFamily: string | null; readonly fontFamilyEastAsia: string | null; readonly fontFamilyComplexScript: string | null;
    /** Opaque slot hint handed back to the profile's font selection. */
    readonly fontSelectionHint: unknown; readonly underline: boolean | null; readonly strike: boolean | null;
    readonly color: string | null;
  } | null;
  /** Adjacent-paragraph spacing context: identities and rules compared with sibling paragraphs. */
  readonly spacingContext?: Pick<QuireBlockSpacingContext, "key" | "contextual" | "listKey" | "automatic"> | undefined;
  /** Frame the paragraph leaves the text flow into; absent for paragraphs in the flow. */
  readonly frame?: QuireBlockFrameSpec | undefined;
  /** Fill and logical borders, or null for a plain paragraph. */
  readonly decoration: {
    /** Symmetric expansion of the text indentation interval in CSS pixels. */
    readonly inlineOutset?: number | undefined;
    readonly fill?: string | undefined; readonly top?: QuireParagraphBorder | undefined;
    readonly bottom?: QuireParagraphBorder | undefined; readonly start?: QuireParagraphBorder | undefined;
    readonly end?: QuireParagraphBorder | undefined; readonly between?: QuireParagraphBorder | undefined;
    /** Adjacent paragraphs with equal keys form one border group. */
    readonly groupKey?: string | undefined;
  } | null;
}
