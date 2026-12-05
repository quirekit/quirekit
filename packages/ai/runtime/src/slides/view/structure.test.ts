import { describe, expect, it } from "vitest";
import { planQuireAiSlidesEdit } from "../edit/plan";
import { createQuireAiSlidesEditOperation } from "../edit/schema";
import type { QuireAiSlidesShape, QuireAiSlidesSnapshot } from "../types";
import { createQuireAiSlidesIdentity, renderQuireAiSlidesView } from "./view";

/**
 * @param id - Shape id.
 * @param text - Text, empty for a drawn shape.
 * @param x - Left in centimetres.
 * @param y - Top in centimetres.
 * @param extra - Other fields.
 * @returns A shape 2cm square.
 */
const shape = (id: number, text: string, x: number, y: number, extra: Partial<QuireAiSlidesShape> = {}): QuireAiSlidesShape => ({
  id, name: `Shape ${id}`, kind: "text", placeholder: null, text, bounds: { x: x * 360000, y: y * 360000, width: 720000, height: 720000 }, ...extra
});

/** A timeline slide: title, two columns of year and circle along an axis, a takeaway in a box, and two page marks. */
const deck: QuireAiSlidesSnapshot = {
  size: { width: 12_192_000, height: 6_858_000 },
  slides: [{
    key: "a", layout: null, hidden: false, notes: "",
    shapes: [
      shape(2, "学习工具每十年换一代", 1, 1),
      shape(3, "", 0, 9, { kind: "connector", form: "line" }),
      shape(4, "1998", 2, 4), shape(5, "", 2, 6, { form: "ellipse" }),
      shape(6, "2008", 8, 4), shape(7, "", 8, 6, { form: "ellipse" }),
      shape(8, "", 1, 12, { form: "roundRect" }), shape(9, "更快找到可信的资料", 1.5, 12.2),
      shape(10, "", 30, 1, { form: "ellipse" }), shape(11, "", 31, 1, { form: "ellipse" })
    ],
    structure: {
      header: [2],
      content: [
        { kind: "items", layout: "row", items: [[4, 5], [6, 7]], links: [3] },
        { kind: "box", shape: 8, holds: [{ kind: "shape", shape: 9 }] }
      ],
      furniture: [10, 11]
    }
  }]
};

describe("structured slide view", () => {
  it("lists the header, items as one unit, boxes with what they hold and furniture on one line", () => {
    const text = renderQuireAiSlidesView(deck, createQuireAiSlidesIdentity()).text;
    expect(text).toContain("[b1] header @1,1 2×2cm: 学习工具每十年换一代");
    expect(text).toContain("[u1] 2 items side by side, joined by [b2] line:");
    expect(text).toContain("[u1.1] @2,4 2×4cm: [b3] 1998; drawn: [b4] ellipse");
    expect(text).toContain("[u1.2] @8,4 2×4cm: [b5] 2008; drawn: [b6] ellipse");
    expect(text).toContain("[b7] box @1,12 2×2cm");
    expect(text).toContain("      [b8] text @1.5,12.2 2×2cm: 更快找到可信的资料");
    expect(text).toContain("furniture, as on other slides: drawn: [b9]–[b10] ellipse ×2");
  });

  it("lists the parts of a drawing on one line, and with their frames when asked for details", () => {
    const drawing: QuireAiSlidesSnapshot = { ...deck, slides: [{
      key: "b", layout: null, hidden: false, notes: "",
      shapes: [shape(2, "", 1, 1, { kind: "group" }), ...[3, 4, 5, 6].map(id => shape(id, "", id, 2, { parent: 2, form: "freeform" }))],
      structure: { header: [], content: [{ kind: "shape", shape: 2 }], furniture: [] }
    }] };
    expect(renderQuireAiSlidesView(drawing, createQuireAiSlidesIdentity()).text).toContain("[b1] group @1,1 2×2cm\n      drawn: [b2]–[b5] freeform ×4");
    expect(renderQuireAiSlidesView(drawing, createQuireAiSlidesIdentity(), { details: true }).text).toContain("[b5] freeform @6,2 2×2cm");
  });

  it("deletes one item, or a whole unit with the line joining it", () => {
    const identity = createQuireAiSlidesIdentity();
    renderQuireAiSlidesView(deck, identity);
    const scope = { snapshot: deck, identity, commands: new Map(), operation: createQuireAiSlidesEditOperation(new Map()) };
    const shapes = (blocks: string[]) => planQuireAiSlidesEdit([{ op: "delete", blocks }], scope).steps.map(step => step.step.kind === "delete_shape" ? step.step.shape : null);
    expect(shapes(["u1.2"])).toEqual([6, 7]);
    expect(shapes(["u1"])).toEqual([4, 5, 6, 7, 3]);
    // Deleting every item shape by shape takes the axis too.
    expect(shapes(["b3", "b4", "b5", "b6"])).toEqual([4, 5, 6, 7, 3]);
    expect(planQuireAiSlidesEdit([{ op: "delete", blocks: ["u1.3"] }], scope).failures[0]?.message).toContain("that unit has 2 items");
  });
});
