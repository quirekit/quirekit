import { Node, QuireEditor } from "@quirekit/core";
import { createQuireMemoryMediaRepository, readQuireDocumentPackage, writeQuireDocumentPackage, type QuireMediaAssetKind } from "@quirekit/media";
import { StarterKit } from "@quirekit/starter-kit";
import { describe, expect, it } from "vitest";
import { classicEditorBuiltinPlugin } from "./plugin";

/** Test block whose only attribute is a media reference, like a picture. */
const Figure = Node.create({
  name: "figure",
  group: "block",
  atom: true,
  addAttributes: () => ({ source: { default: null } })
});

/** @param repository - Media repository owned by this editor instance. @param prefix - Identity prefix the host issues. @returns Host media services. */
function hostMedia(repository = createQuireMemoryMediaRepository(), prefix = "host") {
  let next = 0;
  return { sink: repository, registrar: repository, resolver: repository,
    createAssetId: (kind: QuireMediaAssetKind) => `${prefix}-${kind}-${next++}` };
}

/** @returns Package service of the built-in plugin. */
function packageService() {
  const service = classicEditorBuiltinPlugin.services?.find(candidate => candidate.id === "package");
  if (!service?.import || !service.export) throw new Error("The built-in plugin has no document package service.");
  return service;
}

/** @param editor - Target editor. @param media - Host media. @param accept - Whether the write boundary accepts. @returns Service context. */
function context(editor: QuireEditor, media: ReturnType<typeof hostMedia>, accept = true) {
  return { editor, signal: new AbortController().signal, instance: { media },
    commit(write: () => boolean) { if (!accept || !write()) throw new Error("rejected"); } } as never;
}

describe("QuireKit document package service", () => {
  it("exports the document with its assets and imports it under new host identities", async () => {
    const sourceRepository = createQuireMemoryMediaRepository();
    const reference = sourceRepository.put({ assetId: "photo", kind: "image", mimeType: "image/png", bytes: new Uint8Array([137, 80, 78, 71]) });
    const source = new QuireEditor({ extensions: [StarterKit, Figure], content: { type: "doc", content: [
      { type: "paragraph", content: [{ type: "text", text: "Caption" }] },
      { type: "figure", attrs: { source: reference } }
    ] } });
    const target = new QuireEditor({ extensions: [StarterKit, Figure] });
    const targetRepository = createQuireMemoryMediaRepository();
    try {
      const exported = await packageService().export!(context(source, hostMedia(sourceRepository)));
      expect(exported).toMatchObject({ fileName: "document.qdoc", mimeType: "application/vnd.quirekit.document+zip" });
      expect(readQuireDocumentPackage(exported.data as Uint8Array).assets).toHaveLength(1);

      await packageService().import!(context(target, hostMedia(targetRepository, "target")), { data: exported.data, fileName: "document.qdoc" });
      expect(target.state.doc.textContent).toBe("Caption");
      let imported: unknown;
      target.state.doc.descendants(node => { if (node.type.name === "figure") imported = node.attrs.source; });
      expect(imported).toEqual({ kind: "asset", assetId: "target-image-0" });
      expect(targetRepository.resolve(imported as never)?.bytes).toEqual(new Uint8Array([137, 80, 78, 71]));
    } finally { source.destroy(); target.destroy(); }
  });

  it("leaves no accepted assets when the document write is refused", async () => {
    const sourceRepository = createQuireMemoryMediaRepository();
    const reference = sourceRepository.put({ assetId: "photo", kind: "image", mimeType: "image/png", bytes: new Uint8Array([1]) });
    const source = new QuireEditor({ extensions: [StarterKit, Figure], content: { type: "doc", content: [{ type: "figure", attrs: { source: reference } }] } });
    const target = new QuireEditor({ extensions: [StarterKit, Figure] });
    const targetRepository = createQuireMemoryMediaRepository();
    try {
      const exported = await packageService().export!(context(source, hostMedia(sourceRepository)));
      await expect((async () => packageService().import!(context(target, hostMedia(targetRepository, "target"), false),
        { data: exported.data, fileName: "document.qdoc" }))()).rejects.toThrow("rejected");
      expect(targetRepository.has("target-image-0")).toBe(false);
    } finally { source.destroy(); target.destroy(); }
  });

  it("rolls back registered assets when the packaged document is invalid", async () => {
    const sourceRepository = createQuireMemoryMediaRepository();
    const reference = sourceRepository.put({ assetId: "photo", kind: "image", mimeType: "image/png", bytes: new Uint8Array([1]) });
    const written = await writeQuireDocumentPackage({ type: "doc", content: [
      { type: "figure", attrs: { source: reference } }, { type: "unknownNode" }
    ] }, sourceRepository);
    const target = new QuireEditor({ extensions: [StarterKit, Figure] });
    const targetRepository = createQuireMemoryMediaRepository();
    try {
      const before = target.state.doc;
      await expect((async () => packageService().import!(context(target, hostMedia(targetRepository, "target")),
        { data: written.bytes, fileName: "broken.qdoc" }))()).rejects.toThrow();
      expect(target.state.doc).toBe(before);
      expect(targetRepository.has("target-image-0")).toBe(false);
    } finally { target.destroy(); }
  });
});
