import { useEffect, useRef, useState } from "react";
import { prepareSignaturePhoto } from "@quirekit/editor-ui/controls";
import type { SealLibraryItem } from "@quirekit/seal";
import type { SignatureImage } from "@quirekit/seal/browser";

/**
 * Keeps the processed signature stable across mode changes and drops late photo decodes.
 * @param item - Existing appearance being edited.
 * @param owner - Host document providing image decoding.
 * @param zh - Input language.
 * @returns Latest photo, preview and pending/error state for the save action.
 */
export function useSignaturePhoto(item: SealLibraryItem | undefined, owner: Document | undefined, zh: boolean) {
  const [image, update] = useState<SignatureImage | undefined>(() => item?.source?.kind === "image" ? { png: item.png, size: item.size } : undefined);
  const [url, display] = useState<string>();
  const [error, fail] = useState("");
  const [busy, pending] = useState(false);
  const attempt = useRef(0);
  useEffect(() => () => { attempt.current++; }, []);
  useEffect(() => {
    if (!image) { display(undefined); return; }
    const next = URL.createObjectURL(new Blob([image.png.slice()], { type:"image/png" }));
    display(next);
    return () => URL.revokeObjectURL(next);
  }, [image]);
  /** @param file - Selected signature photo, absent on cancellation. @returns Completion of this decode attempt. */
  async function choose(file: File | undefined): Promise<void> {
    if (!file) return;
    const token = ++attempt.current;
    pending(true);
    fail("");
    update(undefined);
    try {
      const result = await prepareSignaturePhoto(file, owner ?? document, zh);
      if (token === attempt.current) update(result);
    } catch (cause) {
      if (token === attempt.current) fail(cause instanceof Error ? cause.message : String(cause));
    } finally { if (token === attempt.current) pending(false); }
  }
  return { image, url, busy, error, choose };
}
