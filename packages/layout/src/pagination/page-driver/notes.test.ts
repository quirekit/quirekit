import { describe, expect, it } from "vitest";
import type { QuireMeasuredContainer, QuireMeasuredContainerItem } from "../container";
import { resolveQuirePageGeometryForIndex, type QuirePageGeometry } from "../geometry";
import { driveQuireMeasuredContainerPages } from "../page-driver";
import { appendQuireEndNotes, resolveQuireContinuingPageBody, resolveQuirePageFootnoteAreas } from "../end-notes";

/** Single-column pages with a 100px body. */
const pageGeometry: QuirePageGeometry = {
  pageRect: { x: 0, y: 0, width: 100, height: 120 },
  bodyRect: { x: 0, y: 10, width: 100, height: 100 }
};

/**
 * Builds a container of 10px indivisible items.
 *
 * @param count - Number of items.
 * @param overrides - Per-item field overrides.
 * @returns Measured container.
 */
function container(
  count: number,
  overrides: Readonly<Record<number, Partial<QuireMeasuredContainerItem>>> = {}
): QuireMeasuredContainer {
  return {
    id: "body",
    range: { from: 0, to: count },
    items: Array.from({ length: count }, (_, index) => ({
      id: `item-${index}`,
      range: { from: index, to: index + 1 },
      flowTop: index * 10,
      flowBottom: index * 10 + 10,
      height: 10,
      canSplit: false,
      ...overrides[index]
    }))
  };
}

describe("page-bottom notes", () => {
  it("reserves the note area and its separator below the body content", () => {
    const { fragments } = driveQuireMeasuredContainerPages({
      container: container(10, { 1: { notes: [{ id: "a", height: 25 }] } }),
      pageGeometry,
      noteSeparatorHeight: 5
    });

    // 10 items of 10px no longer fit with a 30px note area: 7 stay on page 1.
    expect(fragments.map((page) => page.range)).toEqual([{ from: 0, to: 7 }, { from: 7, to: 10 }]);
    expect(fragments[0]).toMatchObject({ notes: [{ id: "a", offset: 0, height: 25, continuation: false }], noteAreaHeight: 30 });
    expect(fragments[1]?.notes).toBeUndefined();
  });

  it("moves a line to the next page when its note would not fit below it", () => {
    const { fragments } = driveQuireMeasuredContainerPages({
      container: container(10, { 8: { notes: [{ id: "a", height: 20 }] } }),
      pageGeometry,
      noteSeparatorHeight: 5
    });

    // Line 9 ends at 90px; with its 25px note area it would need 115px.
    expect(fragments.map((page) => page.range)).toEqual([{ from: 0, to: 8 }, { from: 8, to: 10 }]);
    expect(fragments[1]?.notes).toEqual([{ id: "a", offset: 0, height: 20, continuation: false }]);
  });

  it("keeps notes with their column on multi-column pages", () => {
    const { fragments } = driveQuireMeasuredContainerPages({
      container: container(4, { 3: { notes: [{ id: "b", height: 15 }] } }),
      pageGeometry: {
        ...pageGeometry,
        bodyRect: { ...pageGeometry.bodyRect, height: 30 },
        columns: { columns: [{ offset: 0, width: 45 }, { offset: 55, width: 45 }], separator: false, measureWidth: 45 }
      },
      noteSeparatorHeight: 5
    });

    expect(fragments[0]?.columns?.map((column) => [column.range, column.notes?.map((note) => note.id) ?? []])).toEqual([
      [{ from: 0, to: 3 }, []],
      [{ from: 3, to: 4 }, ["b"]]
    ]);
    expect(fragments[0]?.columns?.[1]?.noteAreaHeight).toBe(20);
  });

  it("continues a long note on the next page at a line boundary", () => {
    const { fragments } = driveQuireMeasuredContainerPages({
      container: container(10, { 5: { notes: [{ id: "long", height: 80, lines: [20, 40, 60, 80] }] } }),
      pageGeometry,
      noteSeparatorHeight: 5,
      noteContinuationSeparatorHeight: 3
    });

    // Line 6 ends at 60px, leaving 35px below the 5px separator: one 20px note
    // line fits, so line 6 stays and the rest of its note continues.
    expect(fragments[0]?.range).toEqual({ from: 0, to: 6 });
    expect(fragments[0]?.notes).toEqual([{ id: "long", offset: 0, height: 20, continuation: false }]);
    expect(fragments[1]?.notes).toEqual([{ id: "long", offset: 20, height: 60, continuation: true }]);
    expect(fragments[1]?.noteAreaHeight).toBe(63);
    expect(fragments.at(-1)?.range.to).toBe(10);
  });

  it("keeps room for the continuation notice below a note that continues", () => {
    const { fragments } = driveQuireMeasuredContainerPages({
      container: container(10, { 4: { notes: [{ id: "long", height: 80, lines: [10, 20, 30, 40, 50, 60, 70, 80], noticeHeight: 10 }] } }),
      pageGeometry,
      noteSeparatorHeight: 5
    });

    // Line 5 ends at 50px; below the 5px separator 45px remain, of which the notice takes 10px.
    expect(fragments[0]?.range).toEqual({ from: 0, to: 5 });
    expect(fragments[0]?.notes).toEqual([{ id: "long", offset: 0, height: 30, continuation: false }]);
    expect(fragments[0]?.noteAreaHeight).toBe(45);
    expect(fragments[1]?.notes).toEqual([{ id: "long", offset: 30, height: 50, continuation: true }]);
    expect(fragments[1]?.noteAreaHeight).toBe(55);
  });

  it("moves the line when not even the first note line fits", () => {
    const { fragments } = driveQuireMeasuredContainerPages({
      container: container(10, { 9: { notes: [{ id: "x", height: 40, lines: [20, 40] }] } }),
      pageGeometry,
      noteSeparatorHeight: 5
    });

    // Line 10 ends at 100px: nothing of its note fits below it.
    expect(fragments.map((page) => page.range)).toEqual([{ from: 0, to: 9 }, { from: 9, to: 10 }]);
    expect(fragments[1]?.notes).toEqual([{ id: "x", offset: 0, height: 40, continuation: false }]);
  });
});

describe("notes that outlast the text", () => {
  /** A 200px note of 10px lines, twice what a page holds. */
  const long = { id: "long", height: 200, lines: Array.from({ length: 20 }, (_, line) => line * 10 + 10) };

  /**
   * Lists each page's body range and note parts.
   *
   * @param pages - Accepted pages.
   * @returns Body ranges with note offsets and heights.
   */
  const outline = (pages: ReturnType<typeof driveQuireMeasuredContainerPages>["fragments"]) =>
    pages.map((page) => [page.range, page.notes?.map((note) => [note.offset, note.height]) ?? []]);

  it("puts what does not fit below the last text on pages of its own", () => {
    const { fragments } = driveQuireMeasuredContainerPages({
      container: container(2, { 1: { notes: [long] } }), pageGeometry, noteSeparatorHeight: 10
    });

    expect(outline(fragments)).toEqual([
      [{ from: 0, to: 2 }, [[0, 70]]],
      [{ from: 2, to: 2 }, [[70, 90]]],
      [{ from: 2, to: 2 }, [[160, 40]]]
    ]);
    expect(resolveQuirePageFootnoteAreas(fragments[2]!)?.[0]?.rect).toEqual({ x: 0, y: 300, width: 100, height: 50 });
    expect(fragments[2]).toMatchObject({ pageIndex: 2, sourceFlowY: 20, sourceFlowHeight: 0 });
  });

  it("finishes the notes before text that starts a page", () => {
    const { fragments } = driveQuireMeasuredContainerPages({
      container: container(3, { 1: { notes: [long] }, 2: { breakBefore: "page" } }), pageGeometry, noteSeparatorHeight: 10
    });

    expect(outline(fragments)).toEqual([
      [{ from: 0, to: 2 }, [[0, 70]]],
      [{ from: 2, to: 2 }, [[70, 90]]],
      [{ from: 2, to: 2 }, [[160, 40]]],
      [{ from: 2, to: 3 }, []]
    ]);
  });

  it("lets text behind a page break in the text share the page with the notes", () => {
    const { fragments } = driveQuireMeasuredContainerPages({
      container: container(3, { 1: { notes: [long], breakAfter: "page" } }), pageGeometry, noteSeparatorHeight: 10
    });

    expect(outline(fragments).slice(0, 2)).toEqual([
      [{ from: 0, to: 2 }, [[0, 70]]],
      [{ from: 2, to: 3 }, [[70, 80]]]
    ]);
  });

  it("fills every column of a page without text", () => {
    const { fragments } = driveQuireMeasuredContainerPages({
      container: container(1, { 0: { notes: [long] } }),
      pageGeometry: { ...pageGeometry, balanceLastPageColumns: true,
        columns: { columns: [{ offset: 0, width: 45 }, { offset: 55, width: 45 }], separator: false, measureWidth: 45 } },
      noteSeparatorHeight: 10
    });

    expect(fragments.map((page) => page.columns?.map((column) => column.notes?.map((note) => [note.offset, note.height])))).toEqual([
      [[[0, 80]]],
      [[[80, 90]], [[170, 30]]]
    ]);
  });

  it("lets nothing hang into notes", () => {
    const { fragments } = driveQuireMeasuredContainerPages({
      container: container(8, { 0: { notes: [{ id: "a", height: 25 }] }, 7: { pageEndOverhang: 10 } }), pageGeometry, noteSeparatorHeight: 5
    });

    expect(fragments.map((page) => page.range)).toEqual([{ from: 0, to: 7 }, { from: 7, to: 8 }]);
  });
});

describe("notes on a balanced column page", () => {
  const columns: QuirePageGeometry = {
    ...pageGeometry,
    columns: { columns: [{ offset: 0, width: 45 }, { offset: 55, width: 45 }], separator: false, measureWidth: 45 },
    balanceLastPageColumns: true
  };

  it("balances body text only and leaves the notes at the page bottom", () => {
    const { fragments } = driveQuireMeasuredContainerPages({
      container: container(6, { 1: { notes: [{ id: "a", height: 15 }] } }),
      pageGeometry: columns,
      noteSeparatorHeight: 5
    });

    expect(fragments).toHaveLength(1);
    expect(fragments[0]?.columns?.map((column) => column.range)).toEqual([{ from: 0, to: 3 }, { from: 3, to: 6 }]);
    expect(fragments[0]?.columns?.[0]).toMatchObject({ notes: [{ id: "a", height: 15 }], noteAreaHeight: 20 });
    expect(fragments[0]?.noteAreaBottom).toBe(110);
  });

  it("narrows a shared first page above notes already at its bottom", () => {
    expect(resolveQuirePageGeometryForIndex({ ...pageGeometry, firstPageBodyTop: 40, firstPageBodyBottom: 90 }, 0).bodyRect)
      .toEqual({ x: 0, y: 40, width: 100, height: 50 });
    expect(resolveQuirePageGeometryForIndex({ ...pageGeometry, firstPageBodyBottom: 90 }, 1).bodyRect.height).toBe(100);
  });
});

describe("notes beneath the text", () => {
  const beneath: QuirePageGeometry = { ...pageGeometry, notesBeneathText: true };

  it("ends each page's notes right below its last line and paginates as at the page bottom", () => {
    const { fragments } = driveQuireMeasuredContainerPages({
      container: container(10, { 1: { notes: [{ id: "a", height: 25 }] } }),
      pageGeometry: beneath,
      noteSeparatorHeight: 5
    });

    expect(fragments.map((page) => page.range)).toEqual([{ from: 0, to: 7 }, { from: 7, to: 10 }]);
    // Seven 10px lines from y=10 end at 80; the 30px area follows them.
    expect(fragments[0]?.noteAreaBottom).toBe(110);
    const short = driveQuireMeasuredContainerPages({
      container: container(3, { 0: { notes: [{ id: "a", height: 25 }] } }), pageGeometry: beneath, noteSeparatorHeight: 5
    }).fragments[0]!;
    expect(resolveQuirePageFootnoteAreas(short)?.[0]?.rect).toEqual({ x: 0, y: 40, width: 100, height: 30 });
  });

  it("puts the notes after the end notes and starts a continuing section below both", () => {
    const { fragments } = driveQuireMeasuredContainerPages({
      container: container(3, { 0: { notes: [{ id: "a", height: 25 }] } }), pageGeometry: beneath, noteSeparatorHeight: 5
    });
    const [page] = appendQuireEndNotes({ fragments, pageGeometry: beneath, notes: [{ id: "e", height: 10 }],
      separatorHeight: 5, continuationSeparatorHeight: 3 });
    // End notes take the text bottom (40); the 30px note area follows their 15px area.
    expect(page?.endNoteAreas?.[0]?.rect.y).toBe(40);
    expect(resolveQuirePageFootnoteAreas(page!)?.[0]?.rect.y).toBe(55);
    expect(resolveQuireContinuingPageBody(page!)).toEqual({ firstPageBodyTop: 85, firstPageBodyBottom: 110 });
    expect(resolveQuireContinuingPageBody(fragments[0]!)).toEqual({ firstPageBodyTop: 70, firstPageBodyBottom: 110 });
  });

  it("keeps a continuing section above notes at the page bottom", () => {
    const { fragments } = driveQuireMeasuredContainerPages({
      container: container(3, { 0: { notes: [{ id: "a", height: 25 }] } }), pageGeometry, noteSeparatorHeight: 5
    });
    expect(resolveQuireContinuingPageBody(fragments[0]!)).toEqual({ firstPageBodyTop: 40, firstPageBodyBottom: 80 });
  });
});
