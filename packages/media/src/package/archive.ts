import { strFromU8, strToU8, unzipSync, zipSync, type Zippable } from "fflate";
import { createQuireAssetMediaReference, type QuireMediaAssetInput, type QuireMediaAssetResolver } from "../asset";
import { QuireDocumentPackageError } from "./errors";
import { collectQuireMediaAssetIds } from "./references";
import type {
  QuireDocumentPackageAssetEntry,
  QuireDocumentPackageContents,
  QuireDocumentPackageManifest,
  QuireDocumentPackageWriteResult
} from "./types";

const documentPath = "document.json";
const manifestPath = "manifest.json";
const extensions: Readonly<Record<string, string>> = {
  "image/png": "png", "image/jpeg": "jpg", "image/gif": "gif", "image/webp": "webp", "image/svg+xml": "svg",
  "image/bmp": "bmp", "image/tiff": "tif"
};

/**
 * Writes a document and the bytes of every asset it references into one zip.
 * Asset bytes stay raw; a document without assets has no `assets/` entries.
 *
 * @param document - Editor JSON document.
 * @param resolver - Media authority holding the referenced bytes.
 * @returns Package bytes and the referenced assets the resolver could not supply.
 */
export async function writeQuireDocumentPackage(
  document: unknown,
  resolver: QuireMediaAssetResolver | undefined
): Promise<QuireDocumentPackageWriteResult> {
  const entries: Zippable = {};
  const assets: QuireDocumentPackageAssetEntry[] = [];
  const missingAssets: string[] = [];
  for (const assetId of collectQuireMediaAssetIds(document)) {
    const asset = await resolver?.resolve(createQuireAssetMediaReference(assetId));
    if (asset === undefined) {
      missingAssets.push(assetId);
      continue;
    }
    const path = `assets/${assets.length + 1}${extension(asset.fileName, asset.mimeType)}`;
    entries[path] = asset.bytes;
    assets.push({ assetId, kind: asset.kind, mimeType: asset.mimeType, path,
      ...(asset.fileName === undefined ? {} : { fileName: asset.fileName }),
      ...(asset.intrinsicSize === undefined ? {} : { intrinsicSize: asset.intrinsicSize }) });
  }
  const manifest: QuireDocumentPackageManifest = { format: "quirekit-document", version: 1, document: documentPath, assets, missingAssets };
  entries[manifestPath] = strToU8(JSON.stringify(manifest, null, 2));
  entries[documentPath] = strToU8(JSON.stringify(document));
  return { bytes: zipSync(entries, { level: 6 }), missingAssets };
}

/**
 * Reads a document package written by {@link writeQuireDocumentPackage}.
 *
 * @param bytes - Package bytes.
 * @returns The document and its stored assets.
 * @throws QuireDocumentPackageError for a non-package archive, another format, a newer version or a missing entry.
 */
export function readQuireDocumentPackage(bytes: Uint8Array): QuireDocumentPackageContents {
  let entries: Record<string, Uint8Array>;
  try {
    entries = unzipSync(bytes);
  } catch {
    throw new QuireDocumentPackageError("invalid-archive", "The file is not a QuireKit document package.");
  }
  const manifest = readManifest(entries[manifestPath]);
  const documentBytes = entries[manifest.document];
  if (documentBytes === undefined) throw new QuireDocumentPackageError("missing-entry", `Missing package entry: ${manifest.document}.`);
  const assets = manifest.assets.map((entry): QuireMediaAssetInput => {
    const data = entries[entry.path];
    if (data === undefined) throw new QuireDocumentPackageError("missing-entry", `Missing package entry: ${entry.path}.`);
    return { assetId: entry.assetId, kind: entry.kind, mimeType: entry.mimeType, bytes: data,
      ...(entry.fileName === undefined ? {} : { fileName: entry.fileName }),
      ...(entry.intrinsicSize === undefined ? {} : { intrinsicSize: entry.intrinsicSize }) };
  });
  return { document: JSON.parse(strFromU8(documentBytes)) as unknown, assets, missingAssets: manifest.missingAssets };
}

/**
 * @param data - Raw `manifest.json` bytes.
 * @returns A validated manifest.
 */
function readManifest(data: Uint8Array | undefined): QuireDocumentPackageManifest {
  if (data === undefined) throw new QuireDocumentPackageError("missing-entry", `Missing package entry: ${manifestPath}.`);
  let value: unknown;
  try {
    value = JSON.parse(strFromU8(data));
  } catch {
    throw new QuireDocumentPackageError("invalid-manifest", "The package manifest is not valid JSON.");
  }
  const manifest = value as Partial<QuireDocumentPackageManifest> | null;
  if (manifest === null || typeof manifest !== "object" || manifest.format !== "quirekit-document") {
    throw new QuireDocumentPackageError("invalid-manifest", "The file is not a QuireKit document package.");
  }
  if (manifest.version !== 1) {
    throw new QuireDocumentPackageError("unsupported-version", `Unsupported document package version: ${String(manifest.version)}.`);
  }
  if (typeof manifest.document !== "string" || !Array.isArray(manifest.assets) || !Array.isArray(manifest.missingAssets)
    || manifest.assets.some(entry => typeof entry?.assetId !== "string" || typeof entry.path !== "string"
      || (entry.kind !== "image" && entry.kind !== "file") || typeof entry.mimeType !== "string")) {
    throw new QuireDocumentPackageError("invalid-manifest", "The package manifest is malformed.");
  }
  return manifest as QuireDocumentPackageManifest;
}

/**
 * @param fileName - Producer-visible file name, when known.
 * @param mimeType - Media type of the bytes.
 * @returns Archive file extension including its dot, or an empty string.
 */
function extension(fileName: string | undefined, mimeType: string): string {
  const fromName = fileName?.match(/\.([A-Za-z0-9]{1,8})$/u)?.[1];
  const known = fromName ?? extensions[mimeType.toLowerCase()];
  return known === undefined ? "" : `.${known.toLowerCase()}`;
}
