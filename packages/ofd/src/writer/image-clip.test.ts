import { expect, it } from "vitest";
import { OFDDocument } from "../document";
import { openOFDSource } from "../preservation";
import { readOFDScene } from "../scene";

it("projects an image crop in boundary millimetres with both implicit and explicit image transforms", async () => {
  const doc = OFDDocument.create(), page = doc.addPage({ width: 120, height: 90 });
  const image = doc.embedImage(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAYAAAD0In+KAAAAFElEQVR42mNkYGD4z8DAwMDEAAUADikBAQhHsNsAAAAASUVORK5CYII=", "base64"));
  for (const explicit of [false, true]) {
    page.drawImage(image, {
      boundary: { x: 18, y: explicit ? 40 : 10, width: 40, height: 20 },
      ...(explicit ? { ctm: [40, 0, 0, 20, 0, 0] as const } : {}),
      clips: [{ boundary: { x: 4, y: 5, width: 30, height: 8 }, commands: [
        { type: "move", x: 0, y: 0 }, { type: "line", x: 30, y: 0 }, { type: "line", x: 30, y: 8 },
        { type: "line", x: 0, y: 8 }, { type: "close" }
      ] }]
    });
  }
  const [implicit, explicit] = readOFDScene(openOFDSource(await doc.save())).pages[0]!.graphics;
  expect(implicit!.clips).toEqual(explicit!.clips);
  expect(implicit!.clips).toMatchObject([{ transformed: true, areas: [
    { boundary: { x: 4, y: 5, width: 30, height: 8 }, ctm: [0.025, 0, 0, 0.05, 0, 0] }
  ] }]);
});
