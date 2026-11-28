import { expect, it } from "vitest";
import { OFDDocument } from "../../../index";
import { openOFDSource } from "../../source";

const png = Uint8Array.from(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO/a3vQAAAAASUVORK5CYII=", "base64"));

it("writes picture transforms and click actions at insertion, then edits and removes those actions", async () => {
  const document = OFDDocument.create(), font = document.embedFont(undefined, { fontName: "Logical" });
  document.addPage({ width: 210, height: 297 }).drawText("图", { font, size: 4, boundary: { x: 20, y: 20, width: 160, height: 10 }, codes: [{ text: "图", x: 0, y: 4 }] });
  const source = openOFDSource(await document.save()), anchor = source.objects[0]!, id = String(source.nextObjectId(anchor.documentPath));
  const ctm = [-12, 0, 0, 10, 12, -2] as const, uri = "https://example.com/?a=1&b=2";
  const inserted = source.apply([{ type: "insert-image", anchorKey: anchor.key, id, boundary: { x: 40, y: 40, width: 12, height: 8 }, ctm,
    data: png, actions: [{ type: "uri", uri }] }]);
  const image = inserted.objects.find(object => object.id === id)!;
  expect(image.ctm).toEqual(ctm);
  expect(inserted.readTextActions(image.key)).toEqual([{ type: "uri", uri }]);
  const edited = inserted.apply([{ type: "set-object-actions", key: image.key, actions: [{ type: "goto-page", pageId: inserted.pages[0]!.id, left: 20, top: 30 }] }]);
  expect(openOFDSource(edited.save()).readTextActions(image.key)).toEqual([{ type: "goto-page", pageId: inserted.pages[0]!.id, left: 20, top: 30 }]);
  expect(edited.apply([{ type: "set-object-actions", key: image.key, actions: [] }]).readTextActions(image.key)).toEqual([]);
  expect(() => inserted.apply([{ type: "set-object-actions", key: image.key, actions: [{ type: "uri", uri: "" }] }])).toThrow();
});

it("adds actions to a self-closing imported image while retaining its geometry", async () => {
  const document = OFDDocument.create(), image = document.embedImage(png);
  document.addPage({ width: 210, height: 297 }).drawImage(image, { boundary: { x: 20, y: 20, width: 12, height: 10 } });
  const source = openOFDSource(await document.save()), key = source.objects[0]!.key;
  const linked = source.apply([{ type: "set-object-actions", key, actions: [{ type: "uri", uri: "https://example.com" }] }]);
  expect(openOFDSource(linked.save()).readTextActions(key)).toEqual([{ type: "uri", uri: "https://example.com" }]);
  expect(linked.getObject(key)!.boundary).toEqual(source.getObject(key)!.boundary);
});
