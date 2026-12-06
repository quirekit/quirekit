import type {
  DrawingAnchor, DrawingAnchorHorizontalReference, DrawingAnchorMovement,
  DrawingAnchorOffsetPosition, DrawingAnchorVerticalReference
} from "./anchor";

/** One document-space origin. */
export interface DrawingPlacementOrigin {
  /** Horizontal coordinate. */
  readonly x: number;
  /** Vertical coordinate. */
  readonly y: number;
}

/** Laid-out origins of every placement reference, in the object's coordinate space. */
export interface DrawingPlacementReferences {
  /** Anchor character origin. */
  readonly character?: DrawingPlacementOrigin | undefined;
  /** Anchor line origin. */
  readonly line?: DrawingPlacementOrigin | undefined;
  /** Anchor paragraph origin. */
  readonly paragraph?: DrawingPlacementOrigin | undefined;
  /** Receiving column origin. */
  readonly column?: DrawingPlacementOrigin | undefined;
  /** Page margin (body) origin. */
  readonly margin?: DrawingPlacementOrigin | undefined;
  /** Page origin. */
  readonly page?: DrawingPlacementOrigin | undefined;
}

/** Offset placement on both axes. */
export interface DrawingOffsetPlacement {
  /** Horizontal offset placement. */
  readonly horizontalPosition: DrawingAnchorOffsetPosition<DrawingAnchorHorizontalReference>;
  /** Vertical offset placement. */
  readonly verticalPosition: DrawingAnchorOffsetPosition<DrawingAnchorVerticalReference>;
}

/** Requested references; an omitted axis keeps its current reference. */
export interface DrawingPlacementReferenceChoice {
  /** Horizontal reference. */
  readonly horizontal?: DrawingAnchorHorizontalReference | undefined;
  /** Vertical reference. */
  readonly vertical?: DrawingAnchorVerticalReference | undefined;
}

/**
 * Expresses an object origin as offsets from the chosen references, so the object does not move.
 * Alignment on either axis becomes the equivalent offset, as Word does after a drag.
 *
 * @param anchor - Current placement.
 * @param origin - Object origin to keep.
 * @param references - Laid-out reference origins.
 * @param choice - References to express the origin against.
 * @returns Offset placement, or undefined when a reference is not laid out.
 */
export function resolveDrawingOffsetPlacement(
  anchor: Pick<DrawingAnchor, "horizontalPosition" | "verticalPosition">,
  origin: DrawingPlacementOrigin,
  references: DrawingPlacementReferences,
  choice: DrawingPlacementReferenceChoice = {}
): DrawingOffsetPlacement | undefined {
  const horizontal = choice.horizontal ?? anchor.horizontalPosition.relativeTo;
  const vertical = choice.vertical ?? anchor.verticalPosition.relativeTo;
  const h = references[horizontal], v = references[vertical];
  if (h === undefined || v === undefined) return undefined;
  return {
    horizontalPosition: { kind: "offset", relativeTo: horizontal, offset: origin.x - h.x },
    verticalPosition: { kind: "offset", relativeTo: vertical, offset: origin.y - v.y }
  };
}

/**
 * Derives the movement policy that a pair of references implies in DOCX.
 * @param horizontal - Horizontal reference.
 * @param vertical - Vertical reference.
 * @returns Fixed on page only when both axes follow the page.
 */
export function deriveDrawingAnchorMovement(
  horizontal: DrawingAnchorHorizontalReference,
  vertical: DrawingAnchorVerticalReference
): DrawingAnchorMovement {
  return horizontal === "page" && vertical === "page" ? "fixed-on-page" : "move-with-text";
}

/**
 * Switches movement policy by rebasing both axes, keeping the object where it is.
 *
 * Fixed on page follows the page on both axes; moving with text follows the paragraph
 * vertically and the column horizontally when the page owned that axis.
 *
 * @param anchor - Current placement.
 * @param movement - Requested policy.
 * @param origin - Current object origin.
 * @param references - Laid-out reference origins.
 * @returns Movement and placement, or undefined when a reference is not laid out.
 */
export function createDrawingAnchorMovementPlacement(
  anchor: Pick<DrawingAnchor, "horizontalPosition" | "verticalPosition">,
  movement: DrawingAnchorMovement,
  origin: DrawingPlacementOrigin,
  references: DrawingPlacementReferences
): (DrawingOffsetPlacement & { readonly anchorMovement: DrawingAnchorMovement }) | undefined {
  const fixed = movement === "fixed-on-page";
  const vertical = anchor.verticalPosition.relativeTo;
  const placement = resolveDrawingOffsetPlacement(anchor, origin, references, fixed
    ? { horizontal: "page", vertical: "page" }
    : {
        horizontal: anchor.horizontalPosition.relativeTo === "page" ? "column" : undefined,
        vertical: vertical === "page" || vertical === "margin" ? "paragraph" : undefined
      });
  return placement && { anchorMovement: movement, ...placement };
}
