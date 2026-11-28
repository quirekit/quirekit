import { describe, expect, it } from "vitest";
import type { QuireMeasuredContainer } from "../container";
import { createQuirePaginationCheckpointStore } from "../cache";
import type { QuirePageGeometry } from "../geometry";
import { driveQuireMeasuredContainerPages } from "../page-driver";

/** Page geometry with a 25px body: two 10px lines per page. */
const pageGeometry: QuirePageGeometry = {
  pageRect: { x: 0, y: 0, width: 100, height: 30 },
  bodyRect: { x: 0, y: 0, width: 100, height: 25 }
};

/**
 * @param groups - Paragraph of each 10px line, in order.
 * @param shiftFrom - First line whose document positions are one further along.
 * @returns Measured container with one position per line.
 */
function lines(groups: readonly string[], shiftFrom = groups.length): QuireMeasuredContainer {
  return {
    id: "body",
    range: { from: 1, to: groups.length + 1 + (shiftFrom < groups.length ? 1 : 0) },
    items: groups.map((group, index) => {
      const from = index + 1 + (index >= shiftFrom ? 1 : 0);
      return { id: `line-${index}`, range: { from, to: from + 1 }, flowTop: index * 10, flowBottom: index * 10 + 10, height: 10, canSplit: false, group };
    })
  };
}

/** Twenty lines: ten two-line paragraphs, one per page. */
const paragraphs = Array.from({ length: 20 }, (_, index) => `p${index >> 1}`);

describe("checkpoint convergence", () => {
  it("makes no attempt when the whole document is dirty", () => {
    const store = createQuirePaginationCheckpointStore();
    const options = { pageGeometry, paginationCheckpointStore: store, paginationGeometryKey: "fixture" };
    const first = driveQuireMeasuredContainerPages({ ...options, container: lines(paragraphs) });
    const second = driveQuireMeasuredContainerPages({ ...options, container: lines(paragraphs), dirtyRange: { from: 0, to: 22 } });

    expect(second.fragments).toEqual(first.fragments);
    // Every boundary equals the previous one, yet none lies behind the dirty range.
    expect(store.snapshot()).toMatchObject({
      prefixPagesReused: 0, convergenceAttempts: 0, suffixPagesChecked: 0, suffixPagesReused: 0, pagesRecomputed: 20
    });
  });

  it("follows a keep rule that changed without moving or resizing anything", () => {
    const store = createQuirePaginationCheckpointStore();
    const options = { pageGeometry, paginationCheckpointStore: store, paginationGeometryKey: "fixture" };
    const first = lines(paragraphs);
    driveQuireMeasuredContainerPages({ ...options, container: first });
    // The paragraph on the fourth page is now kept with its successor. No anchor of the
    // previous stream differs, so only paginating again can find the new breaks.
    const kept: QuireMeasuredContainer = {
      ...first,
      items: first.items.map(item => item.group === "p3" ? { ...item, keepWithNext: true } : item)
    };
    const fresh = driveQuireMeasuredContainerPages({ pageGeometry, container: kept });
    const second = driveQuireMeasuredContainerPages({ ...options, container: kept, dirtyRange: { from: 0, to: 22 } });

    const before = driveQuireMeasuredContainerPages({ pageGeometry, container: first }).fragments.map(page => page.range);
    expect(fresh.fragments.map(page => page.range)).not.toEqual(before);
    expect(second.fragments).toEqual(fresh.fragments);
  });

  it("verifies the retained suffix once and translates it once", () => {
    const store = createQuirePaginationCheckpointStore();
    const options = { pageGeometry, paginationCheckpointStore: store, paginationGeometryKey: "fixture" };
    driveQuireMeasuredContainerPages({ ...options, container: lines(paragraphs) });
    // The paragraph on the third page changes and everything behind it moves one position.
    const typed = lines(paragraphs, 6);
    const second = driveQuireMeasuredContainerPages({ ...options, container: typed, dirtyRange: { from: 6, to: 7 } });

    expect(second.fragments).toEqual(driveQuireMeasuredContainerPages({ pageGeometry, container: typed }).fragments);
    // The second page read only the first line of that paragraph, which is unchanged.
    expect(store.snapshot()).toMatchObject({
      prefixPagesReused: 2, convergenceAttempts: 1, suffixPagesChecked: 7, suffixPagesReused: 7, pagesRecomputed: 10 + 1
    });
  });

  it("verifies each retained record once when boundaries coincide but the suffix does not line up", () => {
    const store = createQuirePaginationCheckpointStore();
    const options = { pageGeometry, paginationCheckpointStore: store, paginationGeometryKey: "fixture" };
    const first = lines(paragraphs);
    driveQuireMeasuredContainerPages({ ...options, container: first });
    // The first paragraph changes and the last line grows: every boundary equals the previous
    // one, and every suffix fails at the last page.
    const changed: QuireMeasuredContainer = {
      ...first,
      items: first.items.map((item, index) => index === 19 ? { ...item, height: 12, flowBottom: (item.flowBottom ?? 0) + 2 } : item)
    };
    const second = driveQuireMeasuredContainerPages({ ...options, container: changed, dirtyRange: { from: 1, to: 2 } });

    expect(second.fragments).toEqual(driveQuireMeasuredContainerPages({ pageGeometry, container: changed }).fragments);
    // Nine boundaries match; only the first reads the nine records behind it.
    expect(store.snapshot()).toMatchObject({ convergenceAttempts: 1, suffixPagesChecked: 9, suffixPagesReused: 0, pagesRecomputed: 20 });
  });

  it("does not converge on later lines of the edited paragraph", () => {
    const store = createQuirePaginationCheckpointStore();
    const options = { pageGeometry, paginationCheckpointStore: store, paginationGeometryKey: "fixture" };
    // One paragraph covers pages two to four.
    const groups = paragraphs.map((group, index) => index >= 2 && index < 8 ? "long" : group);
    driveQuireMeasuredContainerPages({ ...options, container: lines(groups) });
    const typed = lines(groups, 3);
    const second = driveQuireMeasuredContainerPages({ ...options, container: typed, dirtyRange: { from: 3, to: 4 } });

    expect(second.fragments).toEqual(driveQuireMeasuredContainerPages({ pageGeometry, container: typed }).fragments);
    // The first page read the paragraph and pages two to four hold it: four pages are paginated
    // again, and only the boundary behind the paragraph is compared with the previous stream.
    expect(store.snapshot()).toMatchObject({ convergenceAttempts: 1, suffixPagesReused: 6, pagesRecomputed: 10 + 4 });
  });
});
