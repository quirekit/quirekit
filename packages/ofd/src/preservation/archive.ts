import { deflateSync, unzipSync, zipSync, type Zippable } from "fflate";
import { readArchiveMembers, withoutArchivePrefix } from "./archive-directory";
import { OFDSourceError } from "./error";
import type { OFDSourceOptions } from "./types";

const defaults: Required<OFDSourceOptions> = {
  maxArchiveBytes: 100 * 1024 * 1024,
  maxEntries: 20_000,
  maxEntryBytes: 100 * 1024 * 1024,
  maxTotalEntryBytes: 500 * 1024 * 1024
};

/**
 * Enforces the input budget before allocating the retained copy, including Node Buffers.
 * @param bytes - Caller-owned package bytes.
 * @param options - Caller-provided limits.
 * @returns An independently owned byte array.
 */
export function copySourceArchive(bytes: Uint8Array, options: OFDSourceOptions): Uint8Array {
  const limit = options.maxArchiveBytes ?? defaults.maxArchiveBytes;
  if (!Number.isSafeInteger(limit) || limit <= 0 || bytes.byteLength > limit) {
    throw new OFDSourceError("OFD archive input limit exceeded or invalid.");
  }
  return new Uint8Array(bytes);
}

/**
 * Reads a bounded ZIP without discarding directory entries or duplicate evidence.
 * @param bytes - Copied source archive.
 * @param options - Caller-provided resource limits.
 * @returns Uncompressed entry bytes; the caller owns the returned map.
 */
export function readSourceArchive(
  bytes: Uint8Array,
  options: OFDSourceOptions
): Map<string, Uint8Array> {
  const limits = { ...defaults, ...options };

  for (const limit of Object.values(limits)) {
    if (!Number.isSafeInteger(limit) || limit <= 0) {
      throw new OFDSourceError("Archive limits must be positive integers.");
    }
  }
  if (bytes.length > limits.maxArchiveBytes) {
    throw new OFDSourceError("OFD archive input limit exceeded.");
  }

  const paths = new Set<string>();
  let total = 0;

  try {
    const entries = unzipSync(withoutArchivePrefix(bytes), {
      filter(entry) {
        const normalized = entry.name.endsWith("/") ? entry.name.slice(0, -1) : entry.name;
        if (!safeEntryPath(normalized)) {
          throw new OFDSourceError(`Unsafe archive path: ${entry.name}`);
        }
        if (paths.has(entry.name)) {
          throw new OFDSourceError(`Duplicate archive path: ${entry.name}`);
        }

        paths.add(entry.name);
        total += entry.originalSize;

        if (
          paths.size > limits.maxEntries ||
          entry.originalSize > limits.maxEntryBytes ||
          total > limits.maxTotalEntryBytes
        ) {
          throw new OFDSourceError("OFD archive unpacking limit exceeded.");
        }
        return true;
      }
    });
    if (
      paths.size !== Object.keys(entries).length ||
      [...paths].some(path => !Object.hasOwn(entries, path))
    ) {
      throw new OFDSourceError("ZIP decoder did not preserve all archive entries.");
    }
    return new Map(Object.entries(entries));
  } catch (error) {
    if (error instanceof OFDSourceError) {
      throw error;
    }
    throw new OFDSourceError(`Invalid OFD ZIP archive: ${String(error)}`);
  }
}

/** The archive a package was opened from, so members whose payload did not change keep their compressed bytes. */
export interface SourceArchiveOrigin {
  /** Original package bytes. */
  readonly original: Uint8Array;
  /** Payloads as unpacked from it; a member is unchanged while its payload is the same array. */
  readonly entries: ReadonlyMap<string, Uint8Array>;
}

/**
 * Repackages entry payloads while retaining directory and opaque entries. Members unchanged since the package was
 * opened copy their compressed bytes from the original archive instead of being compressed again, which matters for
 * large embedded fonts and images.
 * @param entries - Original entries with changed payloads substituted.
 * @param origin - Archive the entries came from.
 * @returns A new ZIP; container metadata is deliberately not an identity guarantee.
 */
export function writeSourceArchive(
  entries: ReadonlyMap<string, Uint8Array>,
  origin?: SourceArchiveOrigin
): Uint8Array {
  const members = origin ? readArchiveMembers(withoutArchivePrefix(origin.original)) : undefined;
  const reused =
    members &&
    [...entries].some(([path, bytes]) => origin!.entries.get(path) === bytes && members.has(path));

  if (!reused) {
    const archive: Zippable = Object.create(null);
    for (const [path, bytes] of entries) {
      archive[path] = [bytes, { mtime: new Date(1980, 0, 1), level: 6 }];
    }
    return zipSync(archive);
  }
  // Phase 1: each member's compressed data, copied or compressed now, with what its headers record.
  const archive = withoutArchivePrefix(origin!.original);
  const parts: { name: Uint8Array; method: number; crc: number; size: number; data: Uint8Array }[] =
    [];

  for (const [path, bytes] of entries) {
    const member = origin!.entries.get(path) === bytes ? members!.get(path) : undefined;
    const name = new TextEncoder().encode(path);
    if (member) {
      parts.push({
        name,
        method: member.method,
        crc: member.crc,
        size: member.size,
        data: archive.subarray(member.data, member.data + member.compressed)
      });
    } else {
      parts.push({
        name,
        method: bytes.length ? 8 : 0,
        crc: crc32(bytes),
        size: bytes.length,
        data: bytes.length ? deflateSync(bytes, { level: 6 }) : bytes
      });
    }
  }
  // Phase 2: local headers with their data, then the central directory and its end record.
  const local = parts.reduce((total, part) => total + 30 + part.name.length + part.data.length, 0);
  const central = parts.reduce((total, part) => total + 46 + part.name.length, 0);
  const out = new Uint8Array(local + central + 22);
  const view = new DataView(out.buffer);
  const offsets: number[] = [];
  let at = 0;

  for (const part of parts) {
    offsets.push(at);
    view.setUint32(at, 0x04034b50, true);
    view.setUint16(at + 4, 20, true);
    view.setUint16(at + 6, 0x0800, true);
    view.setUint16(at + 8, part.method, true);
    view.setUint16(at + 10, 0, true);
    view.setUint16(at + 12, dosDate, true);
    view.setUint32(at + 14, part.crc, true);
    view.setUint32(at + 18, part.data.length, true);
    view.setUint32(at + 22, part.size, true);
    view.setUint16(at + 26, part.name.length, true);
    view.setUint16(at + 28, 0, true);
    out.set(part.name, at + 30);
    out.set(part.data, at + 30 + part.name.length);
    at += 30 + part.name.length + part.data.length;
  }
  for (const [index, part] of parts.entries()) {
    view.setUint32(at, 0x02014b50, true);
    view.setUint16(at + 4, 20, true);
    view.setUint16(at + 6, 20, true);
    view.setUint16(at + 8, 0x0800, true);
    view.setUint16(at + 10, part.method, true);
    view.setUint16(at + 12, 0, true);
    view.setUint16(at + 14, dosDate, true);
    view.setUint32(at + 16, part.crc, true);
    view.setUint32(at + 20, part.data.length, true);
    view.setUint32(at + 24, part.size, true);
    view.setUint16(at + 28, part.name.length, true);
    view.setUint16(at + 30, 0, true);
    view.setUint16(at + 32, 0, true);
    view.setUint16(at + 34, 0, true);
    view.setUint16(at + 36, 0, true);
    view.setUint32(at + 38, 0, true);
    view.setUint32(at + 42, offsets[index]!, true);
    out.set(part.name, at + 46);
    at += 46 + part.name.length;
  }

  view.setUint32(at, 0x06054b50, true);
  view.setUint16(at + 8, parts.length, true);
  view.setUint16(at + 10, parts.length, true);
  view.setUint32(at + 12, central, true);
  view.setUint32(at + 16, local, true);
  return out;
}

/** DOS date of 1980-01-01, the timestamp every member is written with. */
const dosDate = (1 << 5) | 1;

const crcTable = Uint32Array.from({ length: 256 }, (_, index) => {
  let value = index;
  for (let bit = 0; bit < 8; bit++) {
    value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  }
  return value >>> 0;
});

/**
 * @param bytes - Payload.
 * @returns Its CRC-32.
 */
function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc = crcTable[(crc ^ byte) & 0xff]! ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/**
 * Finds the member a reference names, tolerating a producer that wrote the path in a different letter case than the
 * archive member, as long as exactly one member matches.
 * @param entries - Archive members.
 * @param path - Normalized package entry path.
 * @returns The existing member path, or undefined when none or several match.
 */
export function findSourceEntryPath(
  entries: ReadonlyMap<string, unknown>,
  path: string
): string | undefined {
  if (entries.has(path)) {
    return path;
  }

  const lower = path.toLowerCase();
  const matches = [...entries.keys()].filter(entry => entry.toLowerCase() === lower);
  return matches.length === 1 ? matches[0] : undefined;
}

/**
 * Finds a resource stored outside the folder its reference names: the only member of the same document folder with
 * the same file name, ignoring letter case.
 * @param entries - Package members.
 * @param path - Normalized entry path the reference resolves to.
 * @returns The member path, or undefined when none or several match.
 */
export function findMisplacedSourceEntry(
  entries: ReadonlyMap<string, unknown>,
  path: string
): string | undefined {
  const slash = path.indexOf("/");
  const name = path.slice(path.lastIndexOf("/") + 1).toLowerCase();

  if (slash < 0 || !name) {
    return undefined;
  }

  const folder = path.slice(0, slash + 1);
  const matches = [...entries.keys()].filter(
    entry =>
      entry.startsWith(folder) && entry.slice(entry.lastIndexOf("/") + 1).toLowerCase() === name
  );
  return matches.length === 1 ? matches[0] : undefined;
}

/**
 * Resolves an OFD package location, accepting absolute paths and bounded dot segments.
 * @param owner - Path of the XML declaring the location.
 * @param location - Decoded ST_Loc value.
 * @returns A normalized package entry path.
 */
export function resolveSourceLocation(owner: string, location: string): string {
  if (!location || /[\\\u0000?#]/u.test(location) || /^[a-z][a-z\d+.-]*:/iu.test(location)) {
    throw new OFDSourceError(`Invalid OFD reference path: ${location}`);
  }

  const parts = location.startsWith("/") ? [] : owner.split("/").slice(0, -1);

  for (const part of location.split("/")) {
    if (!part || part === ".") {
      continue;
    }
    if (part === "..") {
      if (!parts.length) {
        throw new OFDSourceError(`OFD reference path escapes the package: ${location}`);
      }
      parts.pop();
    } else {
      parts.push(part);
    }
  }

  const resolved = parts.join("/");

  if (!safeEntryPath(resolved)) {
    throw new OFDSourceError(`Invalid OFD reference path: ${location}`);
  }
  return resolved;
}

/**
 * Tests whether a ZIP entry names one unambiguous package member.
 * @param path - Entry name without its optional directory slash.
 * @returns Whether the path is safe and normalized.
 */
function safeEntryPath(path: string): boolean {
  return (
    path.length > 0 &&
    !/[\\\u0000]/u.test(path) &&
    !path.startsWith("/") &&
    path.split("/").every(part => part !== "" && part !== "." && part !== "..")
  );
}
