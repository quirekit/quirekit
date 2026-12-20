import type { QuireKitFileUploadChangeDetails } from "./types";

/** @param bytes - Maximum file size. @returns Compact size in the dropzone hint. */
export function fileUploadSizeHint(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 ** 2) return `${Math.round(bytes / 1024)} KB`;
  return `${Number((bytes / 1024 ** 2).toFixed(1))} MB`;
}

/**
 * Acceptance and clearing old rejections may emit separate changes in a single
 * Ark batch. The latter must retain the accepted files even before a host render.
 * @returns A per-upload batch shared by acceptance and change handlers.
 */
export function createFileUploadBatch() {
  let accepted: File[] | undefined;
  return {
    /** @param files - Current accepted result, valid only for this turn. */
    accept(files: File[]) {
      accepted = files;
      queueMicrotask(() => { accepted = undefined; });
    },
    /** @param details - Raw Ark change. @returns Change reflecting the latest acceptance in this batch. */
    change(details: QuireKitFileUploadChangeDetails): QuireKitFileUploadChangeDetails {
      return accepted === undefined ? details : { ...details, acceptedFiles: accepted };
    }
  };
}
