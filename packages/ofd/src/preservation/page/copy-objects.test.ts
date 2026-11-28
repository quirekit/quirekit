import { expect, it } from "vitest";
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
