import { readWorkbookRaster, type WorkbookCellImageAsset } from "@quirekit/workbook";
import { relationshipNs } from "../opc/xml";
import type { XlsxImageAssetReader } from "./types";

/** @param parts - Package entries under the existing decompression budget.
 * @returns Validated local raster resources memoized by actual image-part path. */
export function createXlsxImageAssetReader(parts: Readonly<Record<string, Uint8Array>>): XlsxImageAssetReader {
  const resources = new Map<string, WorkbookCellImageAsset | undefined>();
  return relation => {
    if (!relation?.path || relation.type !== relationshipNs + "/image") return undefined;
    const path = relation.path;
    if (!resources.has(path)) resources.set(path, localRaster(parts[path]));
    return resources.get(path);
  };
}

/** @param bytes - Contained image part. @returns Bounded local PNG/JPEG, when its header supplies a valid intrinsic size. */
function localRaster(bytes: Uint8Array | undefined): WorkbookCellImageAsset | undefined {
  const header = readWorkbookRaster(bytes);
  if (!bytes || !header) return;
  return Object.freeze({ ...header,
    /** @returns Detached original raster bytes. */
    bytes() { return Uint8Array.from(bytes); }
  });
}
