import { describe, expect, it } from "vitest";
import { createQuireMemoryMediaRepository } from "@quirekit/media";
import { inlineSourcePartAssets } from "./json-source-parts";

describe("preserved Word source parts in a saved .json", () => {
  it("writes the bytes of parts other than images and keeps image references", async () => {
    const repository = createQuireMemoryMediaRepository();
    const object = repository.put({ assetId: "object", kind: "file", mimeType: "application/vnd.openxmlformats-officedocument.oleObject", bytes: new Uint8Array([4, 5, 6]), fileName: "oleObject1.bin" });
    const image = repository.put({ assetId: "image", kind: "file", mimeType: "image/png", bytes: new Uint8Array([1]), fileName: "a.png" });
    const lost = { kind: "asset", assetId: "lost" };
    const document = { type: "doc", attrs: { litAstDocumentPreservation: { meta: { preservedXmlResources: { version: 1, references: [], parts: [
      { name: "/word/embeddings/oleObject1.bin", contentType: "application/vnd.openxmlformats-officedocument.oleObject", asset: object },
      { name: "/word/media/a.png", contentType: "image/png", asset: image },
      { name: "/word/embeddings/lost.bin", contentType: "application/octet-stream", asset: lost }
    ] } } } } };
    const written = await inlineSourcePartAssets(document, repository);
    expect((written.attrs as any).litAstDocumentPreservation.meta.preservedXmlResources.parts).toEqual([
      { name: "/word/embeddings/oleObject1.bin", contentType: "application/vnd.openxmlformats-officedocument.oleObject", base64: "BAUG" },
      { name: "/word/media/a.png", contentType: "image/png", asset: image },
      { name: "/word/embeddings/lost.bin", contentType: "application/octet-stream", asset: lost }
    ]);
    expect(await inlineSourcePartAssets({ type: "doc" }, repository)).toEqual({ type: "doc" });
  });
});
