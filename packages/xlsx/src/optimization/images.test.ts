import { readFileSync } from "node:fs";
import { unzipSync, zipSync } from "fflate";
import { expect, it, vi } from "vitest";
import { editPartRelationships } from "../opc/relationships";
import { relationshipNs } from "../opc/xml";
import { optimizeXlsxWithImages } from "./optimize";

/** @param name - Native test workbook. @param path - One embedded picture.
 * @returns Archive with a larger version of the same PNG so the encoder can shrink it. */
function sample(name: string, path: string) {
  const parts = unzipSync(readFileSync(new URL(`../../test/fixtures/${name}`, import.meta.url)));
  const original = parts[path]!;
  const padded = new Uint8Array(original.length + 2048);
  padded.set(original);
  padded.fill(23, original.length);
  parts[path] = padded;
  return { parts, original, padded };
}

it.each([
  ["native-floating-pictures.xlsx", "xl/media/image1.png"],
  ["excel-cell-images.xlsx", "xl/media/image1.png"],
  ["wps-cell-image.xlsx", "xl/media/sample.png"]
])("replaces one eligible image in %s without changing its native relationships", async (name, path) => {
  const { parts, padded, original } = sample(name, path);
  const encode = vi.fn(async ({ bytes }: { bytes: Uint8Array }) => bytes.byteLength === padded.length ? original : undefined);
  const result = await optimizeXlsxWithImages(zipSync(parts, { level: 0 }), encode);
  expect(result.optimized?.compressedImages).toBe(1);
  expect(encode.mock.calls.filter(([input]) => input.bytes.byteLength === padded.length)).toHaveLength(1);
  expect(unzipSync(result.optimized!.bytes)).toEqual({ ...parts, [path]: original });
});

it("preserves a media part also used by a worksheet background or an opaque consumer", async () => {
  const path = "xl/media/sample.png";
  const { parts, original, padded } = sample("wps-cell-image.xlsx", path);
  const relationships = editPartRelationships(parts, "xl/worksheets/sheet1.xml");
  relationships.add(relationshipNs + "/image", "../media/sample.png");
  relationships.write();
  const encode = vi.fn(async () => original);
  const result = await optimizeXlsxWithImages(zipSync(parts, { level: 0 }), encode);
  expect(encode).not.toHaveBeenCalled();
  expect(result.optimized?.compressedImages).toBeUndefined();
  expect(unzipSync(result.optimized!.bytes)[path]).toEqual(padded);
});

it("keeps original raster parts when an encoder fails or changes the image format", async () => {
  const path = "xl/media/sample.png";
  const { parts, padded } = sample("wps-cell-image.xlsx", path);
  const jpeg = unzipSync(readFileSync(new URL("../../test/fixtures/excel-cell-images.xlsx", import.meta.url)))["xl/media/image2.jpeg"]!;
  const source = zipSync(parts, { level: 0 });
  const failed = await optimizeXlsxWithImages(source, async () => { throw new Error("Cannot decode image"); });
  const changed = await optimizeXlsxWithImages(source, async () => jpeg);
  for (const result of [failed, changed]) {
    expect(result.optimized?.compressedImages).toBeUndefined();
    expect(unzipSync(result.optimized!.bytes)[path]).toEqual(padded);
  }
});

it("keeps both frames of an animated PNG", async () => {
  const path = "xl/media/sample.png";
  const { parts } = sample("wps-cell-image.xlsx", path);
  const animation = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAwAAAAICAYAAADN5B7xAAAACGFjVEwAAAACAAAAAPONk3AAAAAaZmNUTAAAAAAAAAAMAAAACAAAAAAAAAAAAAEACgAAGya3gAAAABpJREFUeJxj5KhP+89AAmAiRTEIjGpgIAIAAPkSAfy8fLFBAAAAGmZjVEwAAAABAAAADAAAAAgAAAAAAAAAAAABAAoAAIBVXVQAAAAeZmRBVAAAAAJ4nGM00s47wEACYCJFMQiMamAgAgAAZewBm46lLSoAAAAASUVORK5CYII=", "base64");
  parts[path] = animation;
  const encode = vi.fn(async () => undefined);
  const result = await optimizeXlsxWithImages(zipSync(parts, { level: 0 }), encode);
  expect(encode).not.toHaveBeenCalled();
  expect(unzipSync(result.optimized!.bytes)[path]).toEqual(Uint8Array.from(animation));
});
