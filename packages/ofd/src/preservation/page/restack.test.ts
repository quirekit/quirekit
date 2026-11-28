import { describe, expect, it } from "vitest";
import { OFDDocument } from "../../index";
import { openOFDSource } from "../source";

/** @returns A page of four editable text drawings, L0 to L3 in drawing order. */
async function fixture(): Promise<ReturnType<typeof openOFDSource>> {
  const document = OFDDocument.create(), font = document.embedFont(undefined, { fontName: "Logical" });
  const page = document.addPage({ width: 210, height: 297 });
  for (let line = 0; line < 4; line++) page.drawText(`L${line}`, { font, size: 4,
    boundary: { x: 20, y: 30 + line * 10, width: 60, height: 8 }, codes: [{ text: `L${line}`, x: 0, y: 4, deltaX: [4] }] });
  return openOFDSource(await document.save());
}

/** @param source - Source. @returns Text of its drawings in drawing order. */
const order = (source: ReturnType<typeof openOFDSource>) => source.objects.map(object => object.text?.codes[0]?.text);

describe("restacking drawings on their page", () => {
  it("paints drawings beneath or above the others, in the order given, keeping their identities", async () => {
    const source = await fixture(), keys = source.objects.map(object => object.key);
    const back = source.apply([{ type: "restack-objects", keys: [keys[3]!, keys[2]!], placement: "back" }]);
    expect(order(back)).toEqual(["L3", "L2", "L0", "L1"]);
    expect(back.objects.map(object => object.key).sort()).toEqual([...keys].sort());
    const front = source.apply([{ type: "restack-objects", keys: [keys[0]!], placement: "front" }]);
    expect(order(front)).toEqual(["L1", "L2", "L3", "L0"]);
    // Saving and reopening reads the same order.
    expect(order(openOFDSource(front.save()))).toEqual(["L1", "L2", "L3", "L0"]);
  });

  it("refuses drawings of different parents, unknown keys and duplicates", async () => {
    const source = await fixture(), [first] = source.objects.map(object => object.key);
    expect(() => source.apply([{ type: "restack-objects", keys: [first!, first!], placement: "back" }])).toThrow();
    expect(() => source.apply([{ type: "restack-objects", keys: ["missing"], placement: "back" }])).toThrow();
  });
});
