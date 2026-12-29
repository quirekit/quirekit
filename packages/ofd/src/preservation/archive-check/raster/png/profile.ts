import { profileMatches } from "../../guidance/resources";
import { checkPngStream } from "./stream";

const profileLimit = 1024 * 1024;
const commonTags = ["desc", "wtpt", "cprt"];
const rgbTags = ["rXYZ", "gXYZ", "bXYZ", "rTRC", "gTRC", "bTRC"];

/**
 * Account for the full iCCP chunk before treating it as public colour metadata.
 * Unknown profile classes and tag layouts remain unverified.
 * @param data - One CRC-checked iCCP payload.
 * @param colour - PNG colour type from IHDR.
 * @returns Whether the payload contains exactly one supported ICC display profile.
 */
export function checkedPngProfile(data: Uint8Array, colour: number): boolean {
  const end = data.indexOf(0);
  if (end < 1 || end > 79 || data[end + 1] !== 0 || data.length > profileLimit) return false;
  const name = data.subarray(0, end);
  if (name.some((byte, i) => byte < 32 || (byte > 126 && byte < 161)
    || (byte === 32 && (!i || i === end - 1 || name[i - 1] === 32)))) return false;

  // Size comes from the ICC header, never the compressed length. Reject an
  // overrun immediately, including a second payload after a complete profile.
  let size = 0, profile: Uint8Array | undefined;
  const length = checkPngStream(data.subarray(end + 2), profileLimit, (byte, index) => {
    if (index < 4) {
      size = size * 256 + byte;
      if (index < 3) return;
      if (size < 144 || size > profileLimit || size % 4) throw new Error("Invalid ICC profile size.");
      profile = new Uint8Array(size);
      new DataView(profile.buffer).setUint32(0, size);
    } else {
      if (index >= size) throw new Error("Excess ICC profile data.");
      profile![index] = byte;
    }
  });
  if (!profile || length !== size) return false;
  const gray = colour === 0 || colour === 4;
  return profileMatches(profile, gray ? "GRAY" : "RGB") && displayTags(profile, gray);
}

/** @param bytes - Profile or tag. @param offset - Signature position. @returns Four-byte ICC signature. */
function signature(bytes: Uint8Array, offset: number): string {
  return String.fromCharCode(...bytes.subarray(offset, offset + 4));
}

/**
 * Check v2 matrix/TRC display profiles. The directory may share a complete
 * payload among channels, but partial overlaps and unexplained gaps cannot pass.
 * @param bytes - Full profile with validated model and directory bounds.
 * @param gray - Whether only a gray channel is permitted.
 * @returns Whether every required tag and every byte has a known role.
 */
function displayTags(bytes: Uint8Array, gray: boolean): boolean {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const count = view.getUint32(128);
  if (count > 32 || bytes[8] !== 2 || view.getUint16(10) || signature(bytes, 12) !== "mntr"
    || signature(bytes, 20) !== "XYZ " || view.getUint32(64) > 3 || bytes.subarray(84, 128).some(Boolean)) return false;
  const names = new Set<string>(), areas = new Map<number, number>();
  for (let i = 0; i < count; i++) {
    const at = 132 + 12 * i, name = signature(bytes, at);
    const start = view.getUint32(at + 4), length = view.getUint32(at + 8);
    if (names.has(name) || (areas.has(start) && areas.get(start) !== length)
      || !publicTag(name, bytes.subarray(start, start + length), gray)) return false;
    names.add(name);
    areas.set(start, length);
  }
  const required = [...commonTags, ...(gray ? ["kTRC"] : rgbTags)];
  if (required.some(name => !names.has(name))) return false;
  let next = 132 + count * 12;
  for (const [start, length] of [...areas].sort(([a], [b]) => a - b)) {
    if (start !== next) return false;
    next += Math.ceil(length / 4) * 4;
    if (bytes.subarray(start + length, next).some(Boolean)) return false;
  }
  return next === bytes.length;
}

/** @param name - ICC tag signature. @param data - Exactly its declared payload.
 * @param gray - Model indicated by both PNG and ICC. @returns Whether this tag has the declared public layout.
 */
function publicTag(name: string, data: Uint8Array, gray: boolean): boolean {
  const type = signature(data, 0), view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  if (view.getUint32(4) || (gray ? rgbTags.includes(name) : name === "kTRC")) return false;
  switch (name) {
    case "rXYZ": case "gXYZ": case "bXYZ": case "wtpt": case "bkpt": case "lumi":
      return type === "XYZ " && data.length === 20;
    case "rTRC": case "gTRC": case "bTRC": case "kTRC":
      return type === "curv" && data.length >= 12 && data.length === 12 + 2 * view.getUint32(8);
    case "cprt": return type === "text" && asciiString(data.subarray(8));
    case "desc": case "dmnd": case "dmdd": case "vued":
      return type === "desc" && description(data, view);
    case "chad": return type === "sf32" && data.length === 44;
    case "tech": return type === "sig " && data.length === 12 && data.subarray(8).every(b => b >= 32 && b <= 126);
    case "view": case "meas": return type === name && data.length === 36 && view.getUint32(32) <= 8;
    default: return false;
  }
}

/** @param data - Full ASCII field. @returns Whether a single terminator ends a 7-bit string. */
function asciiString(data: Uint8Array): boolean {
  return data.at(-1) === 0 && data.subarray(0, -1).every(byte => byte > 0 && byte <= 127);
}

/** @param data - ICC v2 textDescriptionType. @param view - Same bytes for big-endian counts.
 * @returns Whether ASCII, Unicode and ScriptCode fields fill the record without hidden tails.
 */
function description(data: Uint8Array, view: DataView): boolean {
  if (data.length < 91) return false;
  const end = 12 + view.getUint32(8);
  if (end + 78 > data.length || !asciiString(data.subarray(12, end))) return false;
  const units = view.getUint32(end + 4), script = end + 8 + units * 2;
  if (script + 70 !== data.length || (units && view.getUint16(script - 2) !== 0)) return false;
  const length = data[script + 2]!;
  return length <= 67 && (!length || data[script + 2 + length] === 0) && !data.subarray(script + 3 + length).some(Boolean);
}
