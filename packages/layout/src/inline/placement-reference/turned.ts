import type { QuireRect } from "@quirekit/renderer";
import type { QuireInlineSourcePlacementDeclaration } from "../source-placement";
import type { QuireInlinePlacementReferenceSet } from "./types";

/** Span along one axis of the logical body. */
interface Span {
  /** Start coordinate. */
  readonly start: number;
  /** Length. */
  readonly size: number;
}

/**
 * Places an object authored on the physical page of a vertical-rl page in its logical body.
 *
 * The logical body shares its top-left corner with the physical body: logical x runs physically
 * downward and logical y runs leftward from the physical right edge. Word measures offsets
 * physically: a horizontal offset relative to the column or a character starts at the physical
 * right edge of the anchor line and moves right, and the object then stays inside the body
 * horizontally; a vertical offset relative to the paragraph or line starts where the paragraph's
 * lines begin and moves down. Page and margin references are the physical page and body.
 *
 * @param references - Logical references of the anchor; `page` is the physical page rectangle.
 * @param declaration - Placement whose extent is the turned footprint.
 * @returns The turned footprint in logical coordinates, or undefined when a reference is missing.
 */
export function resolveQuireTurnedPagePlacementRect(
  references: QuireInlinePlacementReferenceSet,
  declaration: QuireInlineSourcePlacementDeclaration
): QuireRect | undefined {
  // Physical width runs along logical y, physical height along logical x.
  const width = declaration.extent.blockSize, height = declaration.extent.inlineSize, body = references.margin;
  const horizontal = declaration.inlinePlacement, vertical = declaration.blockPlacement;
  const lineTop = (horizontal.reference === "anchor" ? references.anchor : references.line).y;

  // Physical x: a span's physical left edge is its logical end, so offsets move toward logical start.
  const xSpan = readPhysicalXSpan(horizontal.reference, references, body);
  if (xSpan === undefined) return undefined;
  let y = horizontal.kind === "offset"
    ? (horizontal.reference === "anchor" || horizontal.reference === "column" ? lineTop : xSpan.start + xSpan.size) - horizontal.offset - width
    : alignReversed(xSpan, width, horizontal.alignment);
  if (y === undefined) return undefined;
  if (body !== undefined && (horizontal.reference === "anchor" || horizontal.reference === "column")) {
    y = Math.min(Math.max(y, body.y), body.y + body.height - width);
  }

  // Physical y: paragraph and line offsets start where the paragraph's lines begin, before the object's own wrap.
  const ySpan = vertical.reference === "paragraph" || vertical.reference === "line"
    ? { start: references.paragraph.x, size: references[vertical.reference].width }
    : readPhysicalYSpan(vertical.reference, references, body);
  if (ySpan === undefined) return undefined;
  const x = vertical.kind === "offset" ? ySpan.start + vertical.offset : align(ySpan, height, vertical.alignment);
  return x === undefined ? undefined : { x, y, width: height, height: width };
}

/**
 * Reads the logical y span of a horizontal reference.
 *
 * @param reference - Horizontal reference.
 * @param references - Anchor references.
 * @param body - Logical body.
 * @returns Logical y span, or undefined when unavailable.
 */
function readPhysicalXSpan(reference: QuireInlineSourcePlacementDeclaration["inlinePlacement"]["reference"],
  references: QuireInlinePlacementReferenceSet, body: QuireRect | undefined): Span | undefined {
  if (reference === "page") {
    const page = references.page;
    return page === undefined || body === undefined ? undefined
      : { start: body.y + body.x + body.height - page.x - page.width, size: page.width };
  }
  const rect = reference === "anchor" ? references.anchor : references[reference];
  return rect === undefined ? undefined : { start: rect.y, size: rect.height };
}

/**
 * Reads the logical x span of a page or margin vertical reference.
 *
 * @param reference - Vertical reference.
 * @param references - Anchor references.
 * @param body - Logical body.
 * @returns Logical x span, or undefined when unavailable.
 */
function readPhysicalYSpan(reference: "margin" | "page", references: QuireInlinePlacementReferenceSet,
  body: QuireRect | undefined): Span | undefined {
  if (body === undefined) return undefined;
  if (reference === "margin") return { start: body.x, size: body.width };
  const page = references.page;
  return page === undefined ? undefined : { start: body.x + page.y - body.y, size: page.height };
}

/**
 * Aligns an extent in a span whose start is the physical start.
 *
 * @param span - Logical span.
 * @param extent - Object extent along the span.
 * @param alignment - Requested alignment.
 * @returns Logical start, or undefined for alignments needing page sides.
 */
function align(span: Span, extent: number, alignment: string): number | undefined {
  if (alignment === "start") return span.start;
  if (alignment === "center") return span.start + (span.size - extent) / 2;
  return alignment === "end" ? span.start + span.size - extent : undefined;
}

/**
 * Aligns an extent in a span whose start is the physical end, as physical x is along logical y.
 *
 * @param span - Logical span.
 * @param extent - Object extent along the span.
 * @param alignment - Requested alignment.
 * @returns Logical start, or undefined for alignments needing page sides.
 */
function alignReversed(span: Span, extent: number, alignment: string): number | undefined {
  return align(span, extent, alignment === "start" ? "end" : alignment === "end" ? "start" : alignment);
}
