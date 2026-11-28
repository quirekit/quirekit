import { describe, expect, it } from "vitest";
import { OFDDocument } from "../../index";
import { openOFDSource } from "../source";
import type { OFDClip } from "../../model/types";

/** Creates a text drawing with explicit source clipping. @param rectangular - Whether the fill covers its complete boundary. @returns Complete source package. */
async function fixture(rectangular = true): Promise<Uint8Array> {
  const document = OFDDocument.create(), font = document.embedFont(undefined, { fontName: "Logical" });
  const clips: readonly OFDClip[] = [{ boundary: { x: -2, y: -1, width: 50, height: 20 }, commands: [
    { type: "move", x: 0, y: 0 }, { type: "line", x: 50, y: 0 },
    { type: "line", x: 50, y: 20 }, { type: "line", x: 0, y: rectangular ? 20 : 10 }, { type: "close" }
  ] }];
  document.addPage({ width: 210, height: 297 }).drawText("AB", { font, size: 4, clips,
    boundary: { x: 20, y: 30, width: 20, height: 8 }, codes: [{ text: "AB", x: 0, y: 4, deltaX: [4] }] });
  return document.save();
}

describe("source rectangular text clip adapter", () => {
  it("retains fixed page clipping while rebasing a replacement text origin", async () => {
    const source = openOFDSource(await fixture()), object = source.objects[0]!;
    const clip = { x: 18, y: 29, width: 50, height: 20 };
    expect(object.text!.reflowClip).toEqual(clip);
    expect(object.transformable).toBe(false);
    const edited = source.apply([{ type: "replace-text-objects", anchorKey: object.key, keys: [object.key], objects: [
      { id: object.id, templateKey: object.key, size: 4, boundary: { x: 24, y: 32, width: 30, height: 8 },
        codes: [{ text: "CD", x: 0, y: 4, deltaX: [4] }] }
    ] }]);
    const reopened = openOFDSource(edited.save()).getObject(object.key)!;
    expect(reopened.text!.reflowClip).toEqual(clip);
    expect(reopened.text!.codes[0]!.text).toBe("CD");
    expect(reopened.transformable).toBe(false);
    expect(source.modified).toBe(false);
  });

  it("keeps nonrectangular source clips outside the paragraph adapter", async () => {
    const bytes = await fixture(false), source = openOFDSource(bytes), object = source.objects[0]!;
    expect(object.text!.editable).toBe(true);
    expect(object.text!.reflowClip).toBeUndefined();
    expect(() => source.apply([{ type: "replace-text-objects", anchorKey: object.key, keys: [object.key], objects: [
      { id: object.id, templateKey: object.key, size: 4, boundary: object.boundary, codes: [{ text: "C", x: 0, y: 4 }] }
    ] }])).toThrow(/editable/);
    expect(source.save()).toEqual(bytes);
  });

  it("lets text written without clips replace drawings whose clips were their only restriction", async () => {
    const bytes = await fixture(false), source = openOFDSource(bytes), object = source.objects[0]!;
    expect(object.transformable).toBe(false);
    const edited = source.apply([{ type: "replace-text-objects", anchorKey: object.key, keys: [object.key], objects: [
      { id: object.id, templateKey: object.key, size: 4, boundary: object.boundary, codes: [{ text: "C", x: 0, y: 4 }], unclipped: true }
    ] }]);
    const reopened = openOFDSource(edited.save()).getObject(object.key)!;
    expect(reopened.text!.codes[0]!.text).toBe("C");
    expect(reopened.transformable).toBe(true);
  });
});
