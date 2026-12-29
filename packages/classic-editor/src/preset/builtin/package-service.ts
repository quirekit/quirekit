import type { QuireEditorContent, QuireJSONContent } from "@quirekit/core";
import {
  readQuireDocumentPackage,
  remapQuireMediaAssetIds,
  writeQuireDocumentPackage,
  type QuireMediaAssetInput,
  type QuireMediaAssetLease
} from "@quirekit/media";
import type { ClassicEditorImportContext, ClassicEditorImportExportService, ClassicEditorMediaServices } from "../../types";

/** File name suggested for exported document packages. */
const packageFileName = "document.qdoc";
/** Media type of QuireKit document packages. */
const packageMimeType = "application/vnd.quirekit.document+zip";

/**
 * Document service that saves the document together with the bytes of every asset it references.
 * Plain JSON keeps only asset references, which resolve nowhere once the host's repository is gone.
 */
export const classicEditorDocumentPackageService: ClassicEditorImportExportService = {
  id: "package",
  label: { "zh-CN": "QuireKit 文档包", en: "QuireKit document package" },
  format: { id: "qdoc", extensions: [".qdoc"], mimeTypes: [packageMimeType] },
  // Property form: Vite rewrites a method named `import(...)` as a dynamic import.
  import: async (context, input) => {
    const bytes = typeof input.data === "string" ? new TextEncoder().encode(input.data) : input.data;
    await readClassicPackage(context, bytes);
  },
  export: async (context) => {
    return writeClassicPackage(context);
  }
};

/**
 * @param context - Session, resources and guarded commit for this file.
 * @param bytes - Complete QuireKit package.
 */
export async function readClassicPackage(context: Pick<ClassicEditorImportContext, "editor" | "openDocument" | "prepareDocument" | "commit"> & {
  instance: { media: ClassicEditorMediaServices }
}, bytes: Uint8Array): Promise<void> {
  const contents = readQuireDocumentPackage(bytes);
  const media = context.instance.media;
  // Host identities replace packaged ones, so opening one package twice never collides.
  const identities = new Map(contents.assets.map(asset => [asset.assetId, media.createAssetId(asset.kind)]));
  const remapped = remapQuireMediaAssetIds(contents.document, identities) as QuireJSONContent;
  const document: QuireEditorContent = context.openDocument?.(remapped) ?? remapped;
  const assets = contents.assets.map(asset => ({ ...asset, assetId: identities.get(asset.assetId)! }));
  await context.prepareDocument?.(document as QuireJSONContent);
  context.commit(() => writeWithAssets(media, assets,
    () => context.editor.commands.replaceDocument(document, { errorOnInvalidContent: true })));
}

/**
 * @param context - Document and its asset resolver.
 * @returns A complete local package including every referenced resource.
 */
export async function writeClassicPackage(context: {
  editor: ClassicEditorImportContext["editor"]; instance: { media: ClassicEditorMediaServices }
}) {
  const written = await writeQuireDocumentPackage(context.editor.getJSON(), context.instance.media.resolver);
  return { data: written.bytes, fileName: packageFileName, mimeType: packageMimeType };
}

/**
 * Registers assets before the document references them and accepts them only after the write succeeds.
 *
 * @param media - Host media services.
 * @param assets - Assets under their new host identities.
 * @param write - Synchronous document write.
 * @returns Whether the write was accepted.
 */
function writeWithAssets(media: ClassicEditorMediaServices, assets: readonly QuireMediaAssetInput[], write: () => boolean): boolean {
  const leases: QuireMediaAssetLease[] = [];
  let accepted = false;
  try {
    for (const asset of assets) {
      if (media.registrar) leases.push(media.registrar.register(asset));
      else media.sink.put(asset);
    }
    accepted = write();
    if (accepted) for (const lease of leases) lease.accept();
    return accepted;
  } finally {
    if (!accepted) for (const lease of leases) lease.rollback();
  }
}
