import { imageAlt } from "@quirekit/msfe-image";
export { imageAlt as mdImageAlt, imageUploadTypes as mdUploadImageTypes } from "@quirekit/msfe-image";

/**
 * @param storage - Host-provided image service.
 * @param file - Local selection.
 * @param signal - Cancelled on dialog dismissal.
 * @returns The stored address and a suggested alternative when the host has none.
 */
export async function uploadMdDialogImage(storage: import("./types").MdImageStorage, file: File, signal: AbortSignal) {
  const url = await storage.upload(file, { signal, source: "dialog", name: file.name });
  return {url, label:imageAlt(file.name)};
}
