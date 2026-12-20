import type { QuireListMarker } from "../../../../../document-profile/types";
import type { QuireTextblockIndentationGeometry } from "../../indentation";
import type { QuireListMarkerCollisionPolicy } from "../../../../types";
import type { QuireTextFragment } from "@quirekit/layout/text";
import type { WordNumberingMarkerFragmentPlan } from "../types";

const minimumTextWidth = 1;

/**
 * Aligns one generated marker to the first canonical body line box.
 * @param marker - Marker fragment created before body shaping.
 * @param body - Fresh editable body fragments in visual order.
 * @returns Marker sharing the body's baseline and, for exact spacing, clip band.
 */
export function alignWordNumberingMarkerToFirstLine(
  marker: QuireTextFragment,
  body: readonly QuireTextFragment[],
  baselineShift = 0
): QuireTextFragment {
  const firstLine = body[0];
  if (firstLine === undefined) return marker;
  const baseline = firstLine.baseline - baselineShift;
  if (firstLine.clipToLine === true) {
    return { ...marker, clipToLine: true, lineHeight: firstLine.lineHeight, rect: { ...marker.rect, y: firstLine.rect.y, height: firstLine.rect.height }, baseline };
  }
  // The marker box stays inside the first line's box, which already grew for a taller marker: a
  // paragraph strut box reaching above the line would move the line down at a page top.
  const lineBottom = firstLine.rect.y + firstLine.lineHeight;
  const top = Math.min(Math.max(firstLine.rect.y, baseline - (marker.baseline - marker.rect.y)), lineBottom);
  const height = Math.min(marker.lineHeight, lineBottom - top);
  return { ...marker, lineHeight: height, rect: { ...marker.rect, y: top, height }, baseline };
}

/**
 * Aligns every fragment of a generated marker to the first canonical body line box.
 * @param plan - Marker fragments created before body shaping.
 * @param body - Fresh editable body fragments in visual order.
 * @returns Marker fragments in paint order.
 */
export function alignWordNumberingMarkerFragments(
  plan: Pick<WordNumberingMarkerFragmentPlan, "fragment" | "segments" | "baselineShift">,
  body: readonly QuireTextFragment[]
): QuireTextFragment[] {
  return (plan.segments ?? [plan.fragment]).map((marker) => alignWordNumberingMarkerToFirstLine(marker, body, plan.baselineShift));
}

/** Inputs used to position a generated marker inside the hanging interval. */
export interface ResolveQuireTextblockMarkerXOptions {
  /** Resolved list-body geometry. */
  readonly geometry: QuireTextblockIndentationGeometry;
  /** Resolved first-line indentation in CSS pixels; negative values hang. */
  readonly firstLine: number;
  /** Resolved paragraph base direction. */
  readonly baseDirection: "ltr" | "rtl" | "auto";
  /** Measured marker glyph width. */
  readonly markerWidth: number;
  /** Visual gap retained between an end-aligned marker and body text. */
  readonly gap: number;
  /** Logical marker justification from the numbering level. */
  readonly justification: QuireListMarker["justification"];
}

/** Inputs used to reserve first-line body space after marker measurement. */
export interface ResolveQuireTextblockMarkerBodyGeometryOptions {
  /** Following-line paragraph geometry before marker collision handling. */
  readonly geometry: QuireTextblockIndentationGeometry;
  /** Physical marker x in textblock-local CSS pixels. */
  readonly markerX: number;
  /** Measured physical marker width. */
  readonly markerWidth: number;
  /** Suffix advance; an exact one places the first glyph even before the hanging body edge. */
  readonly suffix: { readonly advance: number; readonly exact: boolean };
  /** Physical numbering-level body boundary used by Word-compatible rebound. */
  readonly levelBodyStartX?: number | undefined;
  /** Collision behavior selected by the mounted View. */
  readonly collisionPolicy?: QuireListMarkerCollisionPolicy | undefined;
  /** Resolved paragraph base direction. */
  readonly baseDirection: "ltr" | "rtl" | "auto";
}

/**
 * Positions a generated marker without moving editable paragraph text.
 *
 * Negative first-line indentation defines the hanging interval. Ordered
 * markers normally align toward the body, while bullets align toward the
 * interval's outer edge. The same logical rules mirror under RTL.
 *
 * @param options - Body geometry, indentation, marker metrics, and alignment.
 * @returns Physical marker x in textblock-local CSS pixels.
 */
export function resolveQuireTextblockMarkerX(
  options: ResolveQuireTextblockMarkerXOptions
): number {
  const firstLine = options.firstLine;
  const rtl = options.baseDirection === "rtl";
  const bodyEdge = rtl ? options.geometry.x + options.geometry.width : options.geometry.x;
  if (firstLine >= 0) {
    return rtl ? bodyEdge - firstLine - options.markerWidth : bodyEdge + firstLine;
  }
  const hangingWidth = -firstLine;
  const room = hangingWidth - options.markerWidth;
  const offset = room < options.gap ? 0
    : options.justification === "center" ? room / 2
      : options.justification === "end" ? room - options.gap : 0;
  return rtl ? bodyEdge + hangingWidth - options.markerWidth - offset
    : bodyEdge - hangingWidth + offset;
}

/**
 * Keeps the first editable glyph clear of the generated marker and suffix.
 *
 * Following lines retain the paragraph body interval. An exact suffix target
 * starts the first line itself; a fallback narrows it only when a reduced hanging
 * indent no longer contains marker + suffix. Compact mode clears the prefix
 * exactly; Word-compatible mode rebounds to the level's ordinary body boundary.
 *
 * @param options - Base geometry, measured marker box, suffix, and direction.
 * @returns Collision-adjusted first-line geometry with a stable signature.
 */
export function resolveQuireTextblockMarkerBodyGeometry(
  options: ResolveQuireTextblockMarkerBodyGeometryOptions
): QuireTextblockIndentationGeometry {
  const { geometry } = options;
  const rtl = options.baseDirection === "rtl";
  // Project both directions onto an increasing logical axis before collision
  // handling; following-line geometry remains owned by paragraph indentation.
  const end = rtl ? -geometry.x : geometry.x + geometry.width;
  const requested = rtl ? -(geometry.firstLineX + geometry.firstLineWidth) : geometry.firstLineX;
  const markerEnd = rtl ? -options.markerX : options.markerX + options.markerWidth;
  const required = markerEnd + options.suffix.advance;
  const levelStart = options.levelBodyStartX === undefined ? required
    : rtl ? -options.levelBodyStartX : options.levelBodyStartX;
  const rebound = options.collisionPolicy === "word-compatible" ? Math.max(levelStart, required) : required;
  const start = Math.min(end - minimumTextWidth, options.suffix.exact ? required : requested >= required ? requested : rebound);
  const firstLineX = rtl ? geometry.x : start;
  const firstLineWidth = Math.max(minimumTextWidth, end - start);

  return {
    ...geometry,
    firstLineX,
    firstLineWidth,
    signature: [geometry.x, geometry.width, firstLineX, firstLineWidth]
      .map((value) => value.toFixed(4))
      .join(":")
  };
}
