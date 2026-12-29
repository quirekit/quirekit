import { resolveQuireTableOuterEdgeShift } from "../border/occupancy/lines";
import { resolveQuireTableWidthToCssPixels } from "../grid";
import type {
  QuireTableGridTrack,
  QuireTableLayoutInput,
  QuireTableLength
} from "../types";

/** Horizontal placement facts resolved before table tracks are built. */
export interface QuireTablePlacement {
  /** C1 table indent applied to left/default placement. */
  readonly indent: number;
  /** Width available after applying placement offsets. */
  readonly availableWidth: number;
  /** Width the table declares, or null when its columns decide. */
  readonly declaredWidth: number | null;
  /** Used table width in CSS pixels. */
  readonly width: number;
  /** Document-space x coordinate of the table. */
  readonly x: number;
}

/**
 * Resolves the table's horizontal placement from normalized source metadata.
 *
 * @param input - Table source and containing layout constraints.
 * @returns Placement facts consumed by track and fragment phases.
 */
export function resolveQuireTablePlacement(
  input: QuireTableLayoutInput
): QuireTablePlacement {
  const indent = resolveQuireTableLayoutIndent(input);
  const outset = resolveQuireTableTextEdgeOutset(input);
  const availableWidth = Math.max(1, input.constraints.rect.width + outset.start + outset.end - indent);
  const preferred = resolveQuireTableWidthToCssPixels(input.source.preferredWidth, availableWidth);
  const declaredWidth = preferred !== null && input.constraints.fitToWidth === true ? Math.min(availableWidth, preferred) : preferred;
  const width = declaredWidth ?? availableWidth;

  return {
    indent,
    availableWidth,
    declaredWidth,
    width,
    x: resolveQuireTableLayoutX(input, width, indent)
  };
}

/**
 * Fits an automatic Table to the concrete width retained by tracks.
 *
 * Track resolution initially receives the complete containing width because
 * unresolved columns still need a finite constraint. Once every concrete
 * source/grid decision has produced physical tracks, their covered extent is
 * the authoritative used width for alignment and floating placement. An
 * explicit preferred width stays on the first-pass contract, unless content
 * sized the columns: a word too long for them makes the table wider.
 *
 * @param input - Table source and containing layout constraints.
 * @param placement - Provisional placement used to resolve tracks.
 * @param tracks - Provisional physical tracks.
 * @param cellSpacing - Effective outside and inter-cell spacing.
 * @returns Final placement used by rows, cells, and retained geometry.
 */
export function resolveQuireTablePlacementFromTracks(
  input: QuireTableLayoutInput,
  placement: QuireTablePlacement,
  tracks: readonly QuireTableGridTrack[],
  cellSpacing: number
): QuireTablePlacement {
  const contentSized = input.source.layoutMode === "auto-fit" && input.cellInlineMetrics !== undefined;
  if (tracks.length === 0 || (placement.declaredWidth !== null && !contentSized)) return placement;

  const trackLeft = Math.min(...tracks.map((track) => track.x));
  const trackRight = Math.max(
    ...tracks.map((track) => track.x + track.width)
  );
  const used = Math.max(1, trackRight - trackLeft + (cellSpacing * 2));
  const width = placement.declaredWidth === null ? Math.min(placement.availableWidth, used) : used;
  if (placement.declaredWidth !== null && Math.abs(width - placement.width) < 0.01) return placement;

  return {
    ...placement,
    // Rows with their own cell spacing end where the table does.
    ...(contentSized ? { declaredWidth: width } : {}),
    width,
    x: resolveQuireTableLayoutX(input, width, placement.indent)
  };
}

/**
 * @param input - Table source and layout constraints.
 * @returns How far the table reaches past the containing rect; zero for floating tables, whose reference already moves.
 */
function resolveQuireTableTextEdgeOutset(input: QuireTableLayoutInput): { readonly start: number; readonly end: number } {
  return input.source.floating == null && input.source.textEdgeOutset || { start: 0, end: 0 };
}

/**
 * Resolves the C1 table indent applied before left/default table placement.
 *
 * @param input - Table source and layout constraints.
 * @returns CSS-pixel indent from the containing body start edge.
 */
function resolveQuireTableLayoutIndent(input: QuireTableLayoutInput): number {
  if (
    input.source.floating == null &&
    (input.source.alignment === "center" || input.source.alignment === "right")
  ) {
    return 0;
  }

  const indent = resolveQuireTableIndentToCssPixels(
    input.source.tableIndent,
    input.constraints.rect.width
  );

  // A negative indent moves the table into the leading margin and widens the room it may use.
  return Math.min(indent, Math.max(0, input.constraints.rect.width));
}

/**
 * Resolves a signed table indent; unlike widths, an indent may be negative.
 *
 * @param indent - Normalized source indent.
 * @param percentBase - Containing width for percentage indents.
 * @returns CSS-pixel indent, zero when absent or not finite.
 */
function resolveQuireTableIndentToCssPixels(indent: QuireTableLength | null, percentBase: number): number {
  if (indent?.value == null || !Number.isFinite(indent.value)) return 0;
  if (indent.unit === "px") return indent.value;
  if (indent.unit === "percent") return percentBase * indent.value;
  return 0;
}

/**
 * Resolves the table's horizontal origin inside the available body rect.
 *
 * @param input - Table source and layout constraints.
 * @param tableWidth - Resolved table width in CSS pixels.
 * @param tableIndent - Resolved table indent in CSS pixels.
 * @returns Document x coordinate for the table fragment.
 */
function resolveQuireTableLayoutX(
  input: QuireTableLayoutInput,
  tableWidth: number,
  tableIndent: number
): number {
  if (input.source.floating != null) {
    return input.constraints.rect.x + tableIndent;
  }

  const availableWidth = input.constraints.rect.width;
  const outset = resolveQuireTableTextEdgeOutset(input);

  if (input.source.alignment === "right") {
    // Word moves a right-aligned table by its leading outset, not by its trailing one.
    return input.constraints.rect.x + Math.max(0, availableWidth + outset.start + outset.end - tableWidth) - outset.end;
  }

  // A centered table wider than the body extends past both edges equally.
  if (input.source.alignment === "center") {
    return input.constraints.rect.x + ((availableWidth - tableWidth) / 2);
  }

  return input.constraints.rect.x + tableIndent - outset.start + resolveQuireTableOuterEdgeShift(input);
}
