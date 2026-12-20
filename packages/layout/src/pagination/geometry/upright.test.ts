import { describe, expect, it } from "vitest";
import { transformQuirePoint } from "@quirekit/renderer";
import type { QuirePageTurnPage } from "./types";
import { groupQuirePageTurnNodes, mapQuirePageTurnPoint, turnQuirePageAnswerRects, turnQuirePageArrowKey } from "./page-turn";
import { findQuirePageTurnUprightRect, resolveQuireLayoutCullRect, resolveQuirePageQueryRect,
  resolveQuirePageTurnPages, resolveQuirePageTurnQuerySnapshot } from "./upright";

// A4 portrait with 96px margins: the logical body is 931 × 602 and turns onto the physical 602 × 931 body.
const page: QuirePageTurnPage & { readonly range: { readonly from: number; readonly to: number } } = { pageIndex: 0, pageRect: { x: 0, y: 0, width: 794, height: 1123 },
  bodyRect: { x: 96, y: 96, width: 931, height: 602 }, writingMode: "vertical-rl" as const, range: { from: 0, to: 100 } };
// A 400 × 100 table anchored at the first line, laid out clear of the body past its logical end.
const table = { rect: { x: 96, y: 96, width: 931, height: 0 }, range: { from: 10, to: 30 },
  table: { rect: { x: 1027, y: 96, width: 400, height: 100 }, floating: { upright: true } } };
const snapshot = { documentRect: { x: 0, y: 0, width: 794, height: 1123 }, pages: [page], root: { children: [table] } };

describe("upright table on a vertical page", () => {
  it("occupies its turned box at the start of the line and joins the page holding it", () => {
    const [resolved] = resolveQuirePageTurnPages(snapshot);
    expect(resolved!.upright).toEqual([{ rect: table.table.rect, range: table.range, box: { x: 96, y: 96, width: 100, height: 400 } }]);
    expect(resolveQuireLayoutCullRect(table)).toEqual({ x: 96, y: 96, width: 100, height: 400 });
    const horizontal = { ...snapshot, pages: [{ ...page, writingMode: undefined }] };
    expect(resolveQuirePageTurnPages(horizontal)).toBe(horizontal.pages);
  });

  it("paints the table unturned at the physical body top, right edge against the first column", () => {
    const { turned } = groupQuirePageTurnNodes([table], resolveQuirePageTurnPages(snapshot));
    const group = turned.find((turn) => turn.clip.id.startsWith("page-upright:"))!;
    expect(group.clip.transform).toMatchObject({ a: 1, b: 0, c: 0, d: 1 });
    expect(transformQuirePoint({ x: 1027, y: 96 }, group.clip.transform!)).toEqual({ x: 298, y: 96 });
    expect(turned.find((turn) => turn.clip.id.startsWith("page-turn:"))?.nodes ?? []).not.toContain(table);
  });

  it("maps clicks and answers through the same move and keeps physical arrow keys inside", () => {
    const pages = resolveQuirePageTurnPages(snapshot);
    expect(mapQuirePageTurnPoint(pages, { x: 300, y: 100 })).toEqual({ x: 1029, y: 100 });
    expect(turnQuirePageAnswerRects(pages, { rect: { x: 1030, y: 120, width: 1, height: 20 } }).rect)
      .toEqual({ x: 301, y: 120, width: 1, height: 20 });
    expect(turnQuirePageArrowKey(() => pages, 20, "ArrowUp")).toBe("ArrowUp");
    expect(turnQuirePageArrowKey(() => pages, 50, "ArrowUp")).toBe("ArrowLeft");
    expect(findQuirePageTurnUprightRect(snapshot, { x: 1100, y: 150, width: 1, height: 20 })).toEqual(table.table.rect);
  });

  it("widens queries over the logical body and the table", () => {
    expect(resolveQuirePageTurnQuerySnapshot(snapshot).documentRect).toEqual({ x: 0, y: 0, width: 1427, height: 1123 });
    expect(resolveQuirePageQueryRect(page).width).toBeGreaterThan(1427);
    expect(resolveQuirePageQueryRect({ ...page, writingMode: undefined })).toBe(page.pageRect);
  });
});
