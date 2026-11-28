import { strFromU8, unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { createQuireMemoryMediaRepository } from "../asset";
import {
  QuireDocumentPackageError,
  collectQuireMediaAssetIds,
  readQuireDocumentPackage,
  remapQuireMediaAssetIds,
  writeQuireDocumentPackage
} from ".";

const document = {
  type: "doc",
  attrs: { preservation: { parts: [{ name: "/word/fonts/font1.odttf", asset: { kind: "asset", assetId: "font-1" } }] } },
  content: [
    { type: "image", attrs: { source: { kind: "asset", assetId: "image-1" } } },
    { type: "image", attrs: { source: { kind: "asset", assetId: "image-1" } } },
    { type: "image", attrs: { source: { kind: "external", href: "https://example.com/a.png" } } },
    { type: "note", attrs: { lookalike: { kind: "asset", assetId: "not-a-reference", extra: true } } }
  ]
};

/** @returns Repository holding the two assets the sample document references. */
function repository() {
  const media = createQuireMemoryMediaRepository();
  media.put({ assetId: "image-1", kind: "image", mimeType: "image/png", bytes: new Uint8Array([137, 80, 78, 71]),
    fileName: "photo.png", intrinsicSize: { width: 4, height: 3 } });
  media.put({ assetId: "font-1", kind: "file", mimeType: "application/vnd.openxmlformats-officedocument.obfuscatedFont",
    bytes: new Uint8Array([1, 2, 3, 4, 5]), fileName: "font1.odttf" });
  return media;
}

describe("asset references in documents", () => {
  it("collects each referenced asset once and ignores links and lookalikes", () => {
    expect(collectQuireMediaAssetIds(document)).toEqual(["font-1", "image-1"]);
  });

  it("rewrites references without touching the input", () => {
    const remapped = remapQuireMediaAssetIds(document, new Map([["image-1", "image-9"]]));
    expect(collectQuireMediaAssetIds(remapped)).toEqual(["font-1", "image-9"]);
    expect(collectQuireMediaAssetIds(document)).toEqual(["font-1", "image-1"]);
  });
});

describe("QuireKit document package", () => {
  it("round-trips the document with raw asset bytes and metadata", async () => {
    const written = await writeQuireDocumentPackage(document, repository());
    expect(written.missingAssets).toEqual([]);
    const entries = unzipSync(written.bytes);
    expect(Object.keys(entries).sort()).toEqual(["assets/1.odttf", "assets/2.png", "document.json", "manifest.json"]);
    expect([...entries["assets/1.odttf"]!]).toEqual([1, 2, 3, 4, 5]);
    expect(JSON.parse(strFromU8(entries["manifest.json"]!))).toMatchObject({ format: "quirekit-document", version: 1 });

    const read = readQuireDocumentPackage(written.bytes);
    expect(read.document).toEqual(document);
    expect(read.missingAssets).toEqual([]);
    expect(read.assets).toEqual([
      { assetId: "font-1", kind: "file", mimeType: "application/vnd.openxmlformats-officedocument.obfuscatedFont",
        bytes: new Uint8Array([1, 2, 3, 4, 5]), fileName: "font1.odttf" },
      { assetId: "image-1", kind: "image", mimeType: "image/png", bytes: new Uint8Array([137, 80, 78, 71]),
        fileName: "photo.png", intrinsicSize: { width: 4, height: 3 } }
    ]);
  });

  it("writes no asset directory for a document without assets", async () => {
    const written = await writeQuireDocumentPackage({ type: "doc", content: [] }, undefined);
    expect(Object.keys(unzipSync(written.bytes)).sort()).toEqual(["document.json", "manifest.json"]);
    expect(readQuireDocumentPackage(written.bytes).assets).toEqual([]);
  });

  it("records assets it cannot resolve instead of dropping them silently", async () => {
    const media = createQuireMemoryMediaRepository();
    media.put({ assetId: "image-1", kind: "image", mimeType: "image/png", bytes: new Uint8Array([1]) });
    const written = await writeQuireDocumentPackage(document, media);
    expect(written.missingAssets).toEqual(["font-1"]);
    expect(readQuireDocumentPackage(written.bytes).missingAssets).toEqual(["font-1"]);
  });

  it("rejects packages of another format or a newer version", async () => {
    const { zipSync, strToU8 } = await import("fflate");
    const manifest = (value: object) => zipSync({ "manifest.json": strToU8(JSON.stringify(value)), "document.json": strToU8("{}") });
    expect(() => readQuireDocumentPackage(manifest({ format: "other", version: 1, document: "document.json", assets: [], missingAssets: [] })))
      .toThrow(QuireDocumentPackageError);
    expect(() => readQuireDocumentPackage(manifest({ format: "quirekit-document", version: 2, document: "document.json", assets: [], missingAssets: [] })))
      .toThrow(/version/u);
    expect(() => readQuireDocumentPackage(new Uint8Array([1, 2, 3]))).toThrow(QuireDocumentPackageError);
  });
});
