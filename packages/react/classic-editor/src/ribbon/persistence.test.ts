// @vitest-environment happy-dom
import { expect, it, vi } from "vitest";
import { createQuireMemoryMediaRepository } from "@quirekit/media";
import { downloadEditorFile } from "@quirekit/editor-ui-react";
import { saveFile } from "./persistence";
import type { ClassicFileContext } from "../types";

vi.mock("@quirekit/editor-ui-react", () => ({ downloadEditorFile: vi.fn() }));

it("writes preserved Word parts into the React JSON download without changing the open document", async () => {
  const resolver = createQuireMemoryMediaRepository();
  const asset = resolver.put({ assetId: "object", kind: "file", mimeType: "application/octet-stream",
    fileName: "oleObject.bin", bytes: new Uint8Array([4, 5, 6]) });
  const part = { name: "/word/embeddings/oleObject.bin", contentType: "application/octet-stream", asset };
  const document = { type: "doc", attrs: { litAstDocumentPreservation: {
    meta: { preservedXmlResources: { version: 1, references: [], parts: [part] } }
  } } };
  const context = { editor: { getJSON: () => document }, instance: { media: { resolver } }, name: "test" };
  await saveFile(context as unknown as ClassicFileContext, {}, "json");
  const [, file] = vi.mocked(downloadEditorFile).mock.calls[0]!;
  const saved = JSON.parse(await file.text());
  expect(saved.attrs.litAstDocumentPreservation.meta.preservedXmlResources.parts).toEqual([
    { name: part.name, contentType: part.contentType, base64: "BAUG" }
  ]);
  expect(part.asset).toBe(asset);
});
