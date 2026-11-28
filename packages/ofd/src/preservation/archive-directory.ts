/**
 * Skips data placed before a ZIP whose offsets count from its own start, such as a self-extracting stub: the central
 * directory found from the end-of-directory record tells how far the archive was shifted.
 * @param bytes - Archive bytes.
 * @returns The archive without the prefix, or the same bytes when its offsets already match.
 */
export function withoutArchivePrefix(bytes: Uint8Array): Uint8Array {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  for (let end = bytes.length - 22; end >= Math.max(0, bytes.length - 22 - 0xffff); end--) {
    if (view.getUint32(end, true) !== 0x06054b50) continue;
    const size = view.getUint32(end + 12, true), offset = view.getUint32(end + 16, true);
    if (size === 0xffffffff || offset === 0xffffffff) return bytes;
    const shift = end - size - offset;
    // Only a shift whose directory starts with a central-directory header is a prefix; anything else is left to the decoder.
    return shift > 0 && view.getUint32(end - size, true) === 0x02014b50 ? bytes.subarray(shift) : bytes;
  }
  return bytes;
}

/** One member of an existing archive whose compressed bytes can be copied. */
interface ArchiveMember {
  /** Compression method. */ readonly method: number;
  /** CRC-32 of the payload. */ readonly crc: number;
  /** Payload size. */ readonly size: number;
  /** Compressed size. */ readonly compressed: number;
  /** Offset of the compressed data. */ readonly data: number;
}

/**
 * Finds a member with ZIP encryption flags, independently of OFD's own encryption manifest.
 * @param bytes - Source ZIP, possibly with a self-extracting prefix.
 * @returns The encrypted member path when exposed by the archive directory.
 */
export function findEncryptedSourceArchiveMember(bytes: Uint8Array): string | undefined {
  let encrypted: string | undefined;
  readArchiveMembers(withoutArchivePrefix(bytes), path => { encrypted ??= path; });
  return encrypted;
}

/**
 * Lists the members that can be copied as they are: stored or deflated, unencrypted, without ZIP64 sizes.
 * @param bytes - Archive without any prefix.
 * @param reportEncrypted - Optional observer for member encryption flags.
 * @returns Members by path; empty when the directory cannot be read.
 */
export function readArchiveMembers(bytes: Uint8Array, reportEncrypted?: (path: string) => void): ReadonlyMap<string, ArchiveMember> {
  const found = new Map<string, ArchiveMember>(), view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let end = -1;
  for (let at = bytes.length - 22; at >= Math.max(0, bytes.length - 22 - 0xffff); at--) if (view.getUint32(at, true) === 0x06054b50) { end = at; break; }
  if (end < 0) return found;
  let count = view.getUint16(end + 10, true), at = view.getUint32(end + 16, true);
  const decoder = new TextDecoder();
  if (reportEncrypted && end >= 20 && view.getUint32(end - 20, true) === 0x07064b50) {
    const zip64 = Number(view.getBigUint64(end - 12, true));
    if (zip64 + 56 > end - 20 || view.getUint32(zip64, true) !== 0x06064b50) return found;
    count = Number(view.getBigUint64(zip64 + 32, true));
    at = Number(view.getBigUint64(zip64 + 48, true));
  }
  for (let index = 0; index < count; index++) {
    if (at + 46 > bytes.length || view.getUint32(at, true) !== 0x02014b50) return new Map();
    const flags = view.getUint16(at + 8, true), method = view.getUint16(at + 10, true), crc = view.getUint32(at + 16, true);
    const compressed = view.getUint32(at + 20, true), size = view.getUint32(at + 24, true), nameLength = view.getUint16(at + 28, true);
    const extra = view.getUint16(at + 30, true), comment = view.getUint16(at + 32, true), offset = view.getUint32(at + 42, true);
    const name = decoder.decode(bytes.subarray(at + 46, at + 46 + nameLength));
    at += 46 + nameLength + extra + comment;
    const header = offset + 30 <= bytes.length && view.getUint32(offset, true) === 0x04034b50;
    if (reportEncrypted) {
      // ZIP general purpose flags include traditional, strong and central-directory encryption.
      const localFlags = header ? view.getUint16(offset + 6, true) : 0;
      if ((flags | localFlags) & 0x2041) reportEncrypted(name);
    }
    if (!header || (flags & 1) || (method !== 0 && method !== 8) || [compressed, size, offset].includes(0xffffffff)) continue;
    const data = offset + 30 + view.getUint16(offset + 26, true) + view.getUint16(offset + 28, true);
    if (data + compressed > bytes.length) continue;
    found.set(name, { method, crc, size, compressed, data });
  }
  return found;
}
