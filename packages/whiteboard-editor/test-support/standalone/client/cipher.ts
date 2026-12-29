/** @param bytes - Key material held in the local fragment only. @returns URL-safe base64. */
export function encode(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
}

/** @param key - Optional invitation secret. @returns Per-room authenticated binary codec. */
export async function cipher(key?: string) {
  const raw = key
    ? Uint8Array.from(atob(key.replaceAll("-", "+").replaceAll("_", "/") + "="), (char) => char.charCodeAt(0))
    : crypto.getRandomValues(new Uint8Array(32));
  if (raw.length !== 32 || (key && encode(raw) !== key)) throw new Error("key");
  const secret = await crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
  const encoder = new TextEncoder(),
    decoder = new TextDecoder("utf-8", { fatal: true });
  /** @param id - Room capability namespace. @param kind - Replay policy. @param iv - Random nonce for this frame.
   * @returns Parameters bound to route and message kind. */
  function params(id: string, kind: number, iv: Uint8Array<ArrayBuffer>) {
    return { name: "AES-GCM", iv, additionalData: encoder.encode("qk-board-v1/" + id + "/" + kind) };
  }
  return {
    key: encode(raw),
    /** @param id - Room id. @param kind - Initial, durable or ephemeral. @param text - Local change.
     * @returns Authenticated frame with a fresh IV. */
    async seal(id: string, kind: number, text: string) {
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const body = await crypto.subtle.encrypt(params(id, kind, iv), secret, encoder.encode(text));
      const frame = new Uint8Array(body.byteLength + 13);
      frame[0] = kind;
      frame.set(iv, 1);
      frame.set(new Uint8Array(body), 13);
      return frame;
    },
    /** @param id - Room id. @param data - Untrusted frame. @returns UTF-8 contents after authentication. */
    async open(id: string, data: ArrayBuffer) {
      const kind = new Uint8Array(data)[0]!;
      const body = await crypto.subtle.decrypt(params(id, kind, new Uint8Array(data, 1, 12)), secret, new Uint8Array(data, 13));
      return { kind, text: decoder.decode(body) };
    }
  };
}
