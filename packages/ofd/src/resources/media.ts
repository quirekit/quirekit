/**
 * Identifies local media containers from their headers. Browser decoder support and
 * stream integrity are evaluated separately when a reader actually plays the resource.
 * @param bytes - Package entry, never a URL or a playlist.
 * @param type - Declared role of this resource.
 * @returns Its package format and safe playback MIME, or undefined for unknown data.
 */
export function identifyOFDMedia(bytes: Uint8Array, type: "Audio" | "Video") {
  if (bytes.length < 12 || (type !== "Audio" && type !== "Video")) return;
  const head = String.fromCharCode(...bytes.subarray(0, 12)), role = type.toLowerCase();
  if (head.slice(4, 8) === "ftyp") return { format: "MP4", mime: role + "/mp4" };
  if (head.startsWith("\x1a\x45\xdf\xa3")) return { format: "WebM", mime: role + "/webm" };
  if (head.startsWith("OggS")) return { format: "OGG", mime: role + "/ogg" };
  if (type === "Video") return;
  if (head.startsWith("RIFF") && head.endsWith("WAVE")) return { format: "WAV", mime: "audio/wav" };
  if (head.startsWith("fLaC")) return { format: "FLAC", mime: "audio/flac" };
  if (head.startsWith("ID3") || (bytes[0] === 0xff && (bytes[1]! & 0xe6) === 0xe2)) return { format: "MP3", mime: "audio/mpeg" };
  if (bytes[0] === 0xff && (bytes[1]! & 0xf6) === 0xf0) return { format: "AAC", mime: "audio/aac" };
  return;
}

/** One document-owned audio or video package resource, independent of the poster. */
export class OFDMedia {
  /** @internal */
  readonly documentIdentity: object;
  /** Native multimedia role. */
  readonly type: "Audio" | "Video";
  /** Container determined at registration. */
  readonly format: string;
  readonly #data: Uint8Array;

  /**
   * @param owner - Document identity.
   * @param data - A private copy of the complete audio/video entry.
   * @param type - Resource role used for the action target.
   * @internal
   */
  constructor(owner: object, data: Uint8Array, type: "Audio" | "Video") {
    const container = identifyOFDMedia(data, type);
    if (!container) throw new TypeError("OFD media bytes do not match a supported local " + type + " container.");
    this.documentIdentity = owner;
    this.#data = data;
    this.type = type;
    this.format = container.format;
    Object.freeze(this);
  }

  /** @returns Independently owned package bytes. */
  get data(): Uint8Array {
    return this.#data.slice();
  }
}
