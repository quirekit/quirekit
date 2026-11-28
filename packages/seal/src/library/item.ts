import type { SealLibraryBinding, SealLibraryItem } from "./types";
import { sha256 } from "@noble/hashes/sha2.js";

/**
 * Fingerprints the image bytes and physical size used by a signing-system binding.
 * @param item - Appearance and size. @returns Hex fingerprint.
 */
export function sealAppearanceFingerprint(item: Pick<SealLibraryItem, "png" | "size">): string {
  const hash = sha256.create().update(item.png).update(new TextEncoder().encode(`${item.size.width}x${item.size.height}`)).digest();
  return Array.from(hash, byte => byte.toString(16).padStart(2, "0")).join("");
}

/**
 * @param item - Library item. @returns Its binding while the appearance is still the one bound, otherwise undefined.
 */
export function activeSealBinding(item: SealLibraryItem): SealLibraryBinding | undefined {
  const binding = item.binding;
  if (!binding || binding.appearance !== sealAppearanceFingerprint(item)) return undefined;
  if (binding.validTo && !(Date.parse(binding.validTo) > Date.now())) return undefined;
  return binding;
}

/**
 * Completes a newly created appearance into a library item.
 * @param draft - Kind, name, image, size and source. @param id - Identity from the host. @param created - Creation time.
 * @returns Item without a binding.
 */
export function createSealLibraryItem(draft: Pick<SealLibraryItem, "kind" | "name" | "png" | "size" | "source">, id: string, created = new Date()): SealLibraryItem {
  return { id, kind: draft.kind, name: draft.name, png: draft.png, size: draft.size, source: draft.source, created: created.toISOString() };
}
