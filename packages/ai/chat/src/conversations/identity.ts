/** Derive a local conversation scope without using a possibly shared display filename.
 * @param kind - File family.
 * @param bytes - Original file contents, never sent to the model.
 * @returns An isolated storage key or undefined for environments without a digest service.
 */
export async function aiChatFileKey(kind: string, bytes: Uint8Array): Promise<string | undefined> {
  if (!bytes.length || !globalThis.crypto?.subtle) return;
  try {
    const data = bytes.buffer instanceof ArrayBuffer ? new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.length) : bytes.slice();
    const digest = await crypto.subtle.digest("SHA-256", data);
    return kind + ":" + Array.from(new Uint8Array(digest), value => value.toString(16).padStart(2, "0")).join("");
  } catch { return; }
}
