import { describe, expect, it } from "vitest";
import type { QuireTextFragment } from "../../text";
import type { QuireBodyPlacementBox, QuireLineNumberingRule, QuireLineNumberPlanInput, QuireLineNumberRegion } from "./types";
import { planQuireLineNumbers } from "./line-numbers";

type Box = QuireBodyPlacementBox & { readonly table?: true; readonly suppressed?: true };

/** @param top - Line top in source flow. @returns One fragment of a 20px line. */
function fragment(top: number): QuireTextFragment {
  return { id: `f${top}`, text: "a", range: { from: 0, to: 1 }, rect: { x: 0, y: top, width: 10, height: 20 },
    font: "16px Arial", lineHeight: 20, baseline: top + 15, caretStops: [] } as unknown as QuireTextFragment;
}

/** @param position - Paragraph position. @param tops - Line tops. @param extra - Flags. @returns Paragraph box. */
function paragraph(position: number, tops: readonly number[], extra: Partial<Box> = {}): Box {
  return { range: { from: position, to: position + 3 }, rect: { x: 0, y: tops[0]!, width: 100, height: 20 * tops.length },
    textFragments: tops.map(fragment), ...extra };
}

/** @param pageIndex - Physical page. @param top - Source band top. @returns Region of a 60px band. */
function region(pageIndex: number, top: number): QuireLineNumberRegion {
  return { pageIndex, columnLeft: 100, dy: pageIndex * 1000 - top, sourceTop: top, sourceBottom: top + 60 };
}

/** @param patch - Rule. @param extra - Extra plan input. @returns Shown numbers per page and the plan. */
function run(patch: Partial<QuireLineNumberingRule>, extra: Partial<QuireLineNumberPlanInput<Box>> = {}) {
  const plan = planQuireLineNumbers<Box>({
    boxes: [paragraph(0, [0, 20, 40]), paragraph(3, [60]), paragraph(6, [80, 100])],
    regions: [region(0, 0), region(1, 60)], rule: { countBy: 1, start: 0, distance: 24, restart: "page", ...patch },
    isOpaque: box => box.table === true, counts: box => box.suppressed !== true,
    font: "16px Arial", color: "#000000", measureWidth: text => text.length * 8, carry: undefined, ...extra
  });
  return { pages: Object.fromEntries([...plan.pages].map(([page, entries]) => [page, entries.map(entry => entry.text)])), plan };
}

describe("planQuireLineNumbers", () => {
  it("restarts each page by default and places numbers before the column at the line baseline", () => {
    const { pages, plan } = run({});
    expect(pages).toEqual({ 0: ["1", "2", "3"], 1: ["1", "2", "3"] });
    const first = plan.pages.get(0)![0]!;
    expect(first.rect.x + first.rect.width).toBe(100 - 24);
    expect(first.origin.y).toBe(15);
    expect(plan.carry).toEqual({ count: 3, pageIndex: 1, numbered: true });
  });

  it("continues across pages, shows multiples of countBy and adds the start", () => {
    expect(run({ restart: "continuous" }).pages).toEqual({ 0: ["1", "2", "3"], 1: ["4", "5", "6"] });
    expect(run({ restart: "continuous", countBy: 5, start: 9 }).pages).toEqual({ 0: ["10"], 1: ["15"] });
  });

  it("skips suppressed paragraphs and opaque blocks without counting them, and enters containers", () => {
    const table: Box = { ...paragraph(6, [60]), table: true };
    const container: Box = { range: { from: 0, to: 20 }, rect: { x: 0, y: 0, width: 100, height: 100 },
      children: [paragraph(0, [0]), paragraph(3, [20], { suppressed: true }), table, paragraph(11, [80])] };
    expect(run({ restart: "continuous" }, { boxes: [container] }).pages).toEqual({ 0: ["1"], 1: ["2"] });
  });

  it("continues the previous section's count unless it restarts each section or the previous section had none", () => {
    const carry = { count: 7, pageIndex: 0, numbered: true };
    expect(run({ restart: "continuous" }, { carry }).pages[0]).toEqual(["8", "9", "10"]);
    expect(run({ restart: "section" }, { carry }).pages[0]).toEqual(["1", "2", "3"]);
    expect(run({ restart: "continuous" }, { carry: { ...carry, numbered: false } }).pages[0]).toEqual(["1", "2", "3"]);
    // A page restart continues on the shared page and starts again on the next one.
    expect(run({ restart: "page" }, { carry }).pages).toEqual({ 0: ["8", "9", "10"], 1: ["1", "2", "3"] });
  });

  it("returns no numbers and an empty carry for a section without numbering", () => {
    const { plan } = run({}, { rule: null, carry: { count: 4, pageIndex: 0, numbered: true } });
    expect(plan.pages.size).toBe(0);
    expect(plan.carry.numbered).toBe(false);
  });
});
