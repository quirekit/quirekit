import { expect, it } from "vitest";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { readOFDScene } from "../../scene";
import { OFDDocument } from "../../index";
import { openOFDSource } from "../source";

it("copies text and paths onto another page under new IDs, keeping their content, and reopens them", async () => {
  const document = OFDDocument.create(), font = document.embedFont(undefined, { fontName: "Logical Sans" });
  const page = document.addPage({ width: 210, height: 297 });
  page.drawText("AB", { boundary: { x: 20, y: 30, width: 80, height: 10 }, font, size: 4, codes: [{ text: "AB", x: 0, y: 4, deltaX: [4] }] });
  page.drawPath({ boundary: { x: 10, y: 90, width: 20, height: 10 }, commands: [{ type: "move", x: 0, y: 0 }, { type: "line", x: 20, y: 10 }] });
  document.addPage({ width: 210, height: 297 });
  const source = openOFDSource(await document.save()), [first, second] = source.pages as [typeof source.pages[0], typeof source.pages[0]];
  const originals = source.objects.filter(object => object.pagePath === first.path), next = source.nextObjectId(first.documentPath);
  const ids = [String(next), String(next + 1)];
  const copied = source.apply([{ type: "copy-objects", keys: originals.map(object => object.key), ids, targetPagePath: second.path }]);
  const copies = copied.objects.filter(object => object.pagePath === second.path);
  expect(copies.map(object => object.id)).toEqual(ids);
  expect(copies.map(object => [object.kind, object.boundary, object.text?.codes])).toEqual(originals.map(object => [object.kind, object.boundary, object.text?.codes]));
  expect(copied.objects.filter(object => object.pagePath === first.path).map(object => object.key)).toEqual(originals.map(object => object.key));
  expect(copied.nextObjectId(first.documentPath)).toBe(next + 2);
  const reopened = openOFDSource(copied.save());
  expect(reopened.objects.filter(object => object.pagePath === second.path).map(object => object.text?.codes.map(code => code.text).join(""))).toEqual(["AB", undefined]);
  // A copy on the same page after an anchor, and reserved IDs, are checked.
  const same = source.apply([{ type: "copy-objects", keys: [originals[0]!.key], ids: [String(next)], targetPagePath: first.path, afterKey: originals[1]!.key }]);
  expect(same.objects.filter(object => object.pagePath === first.path).map(object => object.id)).toEqual([...originals.map(object => object.id), String(next)]);
  expect(() => source.apply([{ type: "copy-objects", keys: [originals[0]!.key], ids: [originals[0]!.id], targetPagePath: second.path }])).toThrow();
});

/** @returns Drawings sharing one layer and two resource kinds, plus an empty second page. */
async function referencedObjects() {
  const document = OFDDocument.create(), page = document.addPage({ width: 100, height: 110 });
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAYAAAD0In+KAAAAFElEQVR42mNkYGD4z8DAwMDEAAUADikBAQhHsNsAAAAASUVORK5CYII=", "base64");
  const unit = document.registerCompositeGraphicUnit({ width: 10, height: 10 });
  unit.drawPath({ boundary: { x: 0, y: 0, width: 10, height: 10 },
    commands: [{ type: "move", x: 0, y: 0 }, { type: "line", x: 10, y: 10 }] });
  page.drawImage(document.embedImage(png), { boundary: { x: 10, y: 30, width: 20, height: 12 }, alpha: 224,
    clips: [{ boundary: { x: 0, y: 0, width: 16, height: 10 }, commands: [
      { type: "move", x: 0, y: 0 }, { type: "line", x: 16, y: 0 }, { type: "line", x: 0, y: 10 }, { type: "close" }
    ] }] });
  page.drawComposite(unit, { boundary: { x: 40, y: 70, width: 10, height: 10 } });
  document.addPage({ width: 100, height: 110 });
  return document.save();
}

it("copies image and composite instances in their own layer without cloning or replacing their resources", async () => {
  const bytes = await referencedObjects(), base = openOFDSource(bytes), page = base.pages[0]!;
  const keys = base.objects.map(o => o.key), next = base.nextObjectId(page.documentPath), ids = keys.map((_, n) => String(next + n));
  const change = { type: "copy-objects" as const, keys, ids, targetPagePath: page.path };
  const saved = base.apply([change]).save(), copy = openOFDSource(saved);
  expect(copy.objects.map(o => o.id)).toEqual([...base.objects.map(o => o.id), ...ids]);
  const graphics = readOFDScene(copy).pages[0]!.graphics;
  expect(graphics).toHaveLength(4);
  expect(graphics.slice(2)).toEqual(graphics.slice(0, 2).map((graphic, n) => ({ ...graphic, key: copy.objects[n + 2]!.key })));
  const before = unzipSync(bytes), after = unzipSync(saved);
  expect(Object.keys(after).sort()).toEqual(Object.keys(before).sort());
  for (const part of Object.keys(before)) if (part !== page.path && part !== page.documentPath) {
    expect(after[part]).toEqual(before[part]);
  }
  expect(base.save()).toEqual(bytes);
  expect(() => base.apply([{ ...change, targetPagePath: base.pages[1]!.path }])).toThrow();
  for (const kind of ["ImageObject", "CompositeObject"]) {
    before[page.path] = strToU8(strFromU8(unzipSync(bytes)[page.path]!).replace(
      new RegExp("(<ofd:" + kind + "[^>]*ResourceID=\")\\d+"), "$199999"));
    const broken = openOFDSource(zipSync(before));
    expect(() => broken.apply([change])).toThrow(/resource/iu);
    expect(broken.objects).toHaveLength(2);
  }
});
