import { resolveQuireTableGridTracks, resolveQuireTableWidthToCssPixels } from "../grid";
import { resolveQuireTableCellInsets } from "../metrics";
import { resolveQuireTableCellSpacing, resolveQuireTableCellSpacingOverride } from "../spacing";
import type {
  QuireTableGridCellConstraint,
  QuireTableGridTrack,
  QuireTableLayoutInput,
  QuireTableSourceCell
} from "../types";
import type { QuireTablePlacement } from "./placement";

/** Track and spacing facts shared by measurement and fragment phases. */
export interface QuireTableTrackLayout {
  /** Table-level default separated-border spacing. */
  readonly cellSpacing: number;
  /** Effective separated-border spacing in source-row order. */
  readonly rowCellSpacings: readonly number[];
  /** Canonical table tracks using the table-level spacing. */
  readonly tracks: readonly QuireTableGridTrack[];
  /** Row-local tracks accounting for row spacing overrides. */
  readonly rowTracks: readonly (readonly QuireTableGridTrack[])[];
}

/**
 * Resolves table tracks and row-local spacing before cell measurement.
 *
 * @param input - Table source and optional retained track resolver.
 * @param placement - Resolved table placement.
 * @returns Track facts consumed by later geometry phases.
 */
export function resolveQuireTableTrackLayout(
  input: QuireTableLayoutInput,
  placement: QuireTablePlacement
): QuireTableTrackLayout {
  const cellSpacing = resolveQuireTableCellSpacing(input.source.cellSpacing);
  const rowCellSpacings = input.source.rows.map((row) =>
    resolveQuireTableCellSpacingOverride(row.cellSpacing) ?? cellSpacing
  );
  const cellConstraints = input.source.layoutMode !== "auto-fit" ? [] : createQuireTableGridCellConstraints(
    input,
    placement.width
  );
  const autoFit = cellConstraints.length === 0 ? undefined
    : { declaredWidth: placement.declaredWidth, room: placement.availableWidth };
  // Cache the resolved solver inputs so cell property edits cannot reuse
  // stale tracks when the measured text itself has not changed.
  const inlineMetricsSignature = cellConstraints.length === 0
    ? input.inlineMetricsSignature ?? null
    : JSON.stringify([input.inlineMetricsSignature, cellConstraints, autoFit]);
  // Rows differ only in cell spacing, and most share one value, so each
  // distinct spacing resolves its tracks once instead of once per row.
  const tracksBySpacing = new Map<number | undefined, readonly QuireTableGridTrack[]>();
  const resolveForSpacing = (spacing: number | undefined): readonly QuireTableGridTrack[] => {
    const retained = tracksBySpacing.get(spacing);
    if (retained !== undefined) return retained;
    const resolved = resolveTableGridTracks(input, {
      columns: input.source.columns,
      x: placement.x,
      availableWidth: placement.width,
      cellSpacing: spacing,
      layoutMode: input.source.layoutMode,
      cellConstraints,
      autoFit,
      fitToWidth: input.constraints.fitToWidth
    }, inlineMetricsSignature);
    // Keep the cached grid independent of the enclosing table's floating position.
    const tracks = input.source.floating != null && input.source.layoutMode === "fixed"
      && placement.declaredWidth !== null && !cellSpacing && !rowCellSpacings.some(Boolean)
      && input.source.columns.every(column =>
        (resolveQuireTableWidthToCssPixels(column.width, placement.width) ?? 0) > 0)
      ? expandFloatingTracks(resolved, placement.declaredWidth)
      : resolved;
    const ordered = input.source.direction === "rtl" ? mirrorQuireTableTracks(tracks) : tracks;
    tracksBySpacing.set(spacing, ordered);
    return ordered;
  };
  const tracks = resolveForSpacing(cellSpacing);
  const rowTracks = input.source.rows.map((_, index) => resolveForSpacing(rowCellSpacings[index]));

  return { cellSpacing, rowCellSpacings, tracks, rowTracks };
}

/**
 * Expands a complete floating grid from its first edge to its preferred width.
 *
 * @param tracks - Unmirrored column geometry from the shared resolver.
 * @param width - Explicit table width in CSS pixels.
 * @returns Tracks covering the preferred width without shrinking wider grids.
 */
function expandFloatingTracks(
  tracks: readonly QuireTableGridTrack[],
  width: number
): readonly QuireTableGridTrack[] {
  const first = tracks[0];
  const last = tracks[tracks.length - 1];
  if (!first || !last) return tracks;
  const used = last.x + last.width - first.x;
  if (used <= 0 || width <= used + 0.01) return tracks;
  const ratio = width / used;
  return tracks.map(track => ({
    ...track,
    x: first.x + (track.x - first.x) * ratio,
    width: track.width * ratio
  }));
}

/**
 * Reads the row-local tracks used by a source cell.
 *
 * @param rowTracks - Resolved track sets in source row order.
 * @param cell - Source cell whose start row selects the track set.
 * @param fallbackTracks - Fallback tracks used when the start row is absent.
 * @returns Row-local tracks for the source cell.
 */
export function readQuireTableCellRowTracks(
  rowTracks: readonly (readonly QuireTableGridTrack[])[],
  cell: QuireTableSourceCell,
  fallbackTracks: readonly QuireTableGridTrack[]
): readonly QuireTableGridTrack[] {
  return rowTracks[cell.gridRect.startRow] ?? fallbackTracks;
}

/**
 * Resolves physical tracks through the retained authority when supplied.
 *
 * @param input - Table input carrying the optional retained resolver.
 * @param request - Normalized columns and exact table geometry.
 * @param inlineMetricsSignature - Resolved solver and caller dependencies.
 * @returns Physical tracks in source column order.
 */
function resolveTableGridTracks(
  input: QuireTableLayoutInput,
  request: Parameters<typeof resolveQuireTableGridTracks>[0],
  inlineMetricsSignature: string | null
): readonly QuireTableGridTrack[] {
  return input.resolveGridTracks?.({
    columns: request.columns,
    x: request.x,
    availableWidth: request.availableWidth,
    cellSpacing: request.cellSpacing ?? 0,
    layoutMode: request.layoutMode ?? null,
    cellConstraints: request.cellConstraints ?? [],
    autoFit: request.autoFit,
    inlineMetricsSignature,
    fitToWidth: request.fitToWidth
  }) ?? resolveQuireTableGridTracks(request);
}

/**
 * Creates outer-width constraints from shaped content and effective cell insets.
 *
 * @param input - Table source, layout fallbacks, and measured cell metrics.
 * @param tableWidth - Resolved table width used as the percentage inset base.
 * @returns Semantic cell constraints in source order.
 */
export function createQuireTableGridCellConstraints(
  input: Pick<QuireTableLayoutInput, "source" | "constraints" | "cellInlineMetrics">,
  tableWidth: number
): readonly QuireTableGridCellConstraint[] {
  const rect = { x: 0, y: 0, width: tableWidth, height: 0 };
  const constraints: QuireTableGridCellConstraint[] = [];

  for (const cell of input.source.semanticCells) {
    const metrics = input.cellInlineMetrics?.get(cell.id);
    if (!metrics) {
      continue;
    }

    const insets = resolveQuireTableCellInsets(input, cell, rect);
    const horizontalInsets = insets.left + insets.right;
    const maxContentWidth = Math.max(
      metrics.minContentWidth,
      metrics.maxContentWidth
    );
    const declared = resolveQuireTableWidthToCssPixels(cell.preferredWidth, 1) ?? undefined;
    const isShare = cell.preferredWidth?.unit === "percent";
    // Vertical text takes the width it is given, and text of a declared width
    // wraps whatever the cell says.
    const content = cell.writingMode === undefined
      ? { min: cell.noWrap && declared === undefined ? maxContentWidth : metrics.minContentWidth, max: maxContentWidth }
      : { min: 0, max: 0 };

    constraints.push({
      id: cell.id,
      startColumn: cell.gridRect.startColumn,
      columnSpan: cell.gridRect.columnSpan,
      minWidth: content.min + horizontalInsets,
      maxWidth: content.max + horizontalInsets,
      ...(declared === undefined ? {} : isShare ? { preferredShare: declared } : { preferredWidth: declared })
    });
  }

  return constraints;
}

/**
 * Mirrors tracks inside their own extent for a right-to-left table, so the
 * first grid column sits at the right edge while every track keeps its width.
 *
 * @param tracks - Tracks in source column order laid out left to right.
 * @returns Tracks in source column order with mirrored x positions.
 */
function mirrorQuireTableTracks(tracks: readonly QuireTableGridTrack[]): readonly QuireTableGridTrack[] {
  if (tracks.length < 2) return tracks;
  const left = Math.min(...tracks.map(track => track.x));
  const right = Math.max(...tracks.map(track => track.x + track.width));
  return tracks.map(track => ({ ...track, x: left + right - track.x - track.width }));
}
