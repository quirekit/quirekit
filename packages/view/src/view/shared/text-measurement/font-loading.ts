import { createMeasuredFontFamilies } from "./measured-families";

/** Lifecycle that invalidates browser text measurements after font-set changes. */
export interface BrowserFontMeasurementRevision {
  /** Monotonic revision incremented whenever browser font metrics may change. */
  readonly version: number;
  /**
   * Records a font passed to measurement, so faces of unrelated families can load without a relayout.
   * @param font - CSS font shorthand.
   */
  noteMeasuredFont(font: string): void;
  /**
   * Explicitly invalidates measurements after already-loaded faces are registered.
   * @param relayout - Whether to schedule a relayout; defaults to true.
   */
  invalidate(relayout?: boolean): void;
  /**
   * Invalidates only when a face of a measured family loaded or a loaded face went away since the last check.
   * @param relayout - Whether to schedule a relayout; defaults to true.
   */
  invalidateIfChanged(relayout?: boolean): void;
  /** Releases FontFaceSet listeners owned by the measurement adapter. */
  destroy(): void;
}

/**
 * Tracks browser font loading events for one mounted text-measurement cache.
 *
 * Canvas and SVG can synchronously return fallback metrics while a web font is
 * still loading. Clearing only layout geometry is insufficient because the
 * browser measurement adapter may otherwise replay those fallback widths from
 * its own cache. This lifecycle clears that cache first and advances the shared
 * measurer version so retained shaping and pagination caches also invalidate.
 *
 * @param ownerDocument - Document whose FontFaceSet owns rendered fonts.
 * @param invalidateMeasurements - Callback that clears backend measurement data and, when asked, schedules a relayout.
 * @returns Destroyable monotonic font-measurement revision.
 */
export function createBrowserFontMeasurementRevision(
  ownerDocument: Document,
  invalidateMeasurements: (relayout: boolean) => void
): BrowserFontMeasurementRevision {
  let version = 0;
  const fonts = ownerDocument.fonts;
  // Every cached measurement was taken with exactly these faces loaded.
  let loadedFaces = readLoadedFaces(fonts);
  const invalidate = (relayout = true): void => {
    invalidateMeasurements(relayout);
    version += 1;
    loadedFaces = readLoadedFaces(fonts);
  };
  const measured = createMeasuredFontFamilies();
  const invalidateIfChanged = (relayout = true): void => {
    const current = readLoadedFaces(fonts);
    let added = 0;
    let affected = false;
    for (const face of current) {
      if (loadedFaces.has(face)) continue;
      added += 1;
      if (measured.affects(face.family)) affected = true;
    }
    // A face that is no longer loaded leaves the size short of the kept faces plus the new ones.
    if (affected || current.size !== loadedFaces.size + added) invalidate(relayout);
    else loadedFaces = current;
  };
  // `loadingdone` reports every face finished since loading began, often well after
  // the faces themselves; faces already in the last reset need no relayout.
  const handleFontSetLoaded = (): void => invalidateIfChanged();
  const handleFontSetError = (): void => invalidate();

  fonts?.addEventListener?.("loadingdone", handleFontSetLoaded);
  fonts?.addEventListener?.("loadingerror", handleFontSetError);

  return {
    get version(): number {
      return version;
    },
    noteMeasuredFont: measured.note,
    invalidate,
    invalidateIfChanged,
    destroy(): void {
      fonts?.removeEventListener?.("loadingdone", handleFontSetLoaded);
      fonts?.removeEventListener?.("loadingerror", handleFontSetError);
    }
  };
}

/**
 * @param fonts - Document font set, absent outside browsers.
 * @returns Faces currently usable for measurement.
 */
function readLoadedFaces(fonts: FontFaceSet | undefined): ReadonlySet<FontFace> {
  const loaded = new Set<FontFace>();
  if (fonts === undefined || typeof (fonts as Partial<Iterable<FontFace>>)[Symbol.iterator] !== "function") return loaded;
  for (const face of fonts as Iterable<FontFace>) {
    if (face.status === "loaded") loaded.add(face);
  }
  return loaded;
}
