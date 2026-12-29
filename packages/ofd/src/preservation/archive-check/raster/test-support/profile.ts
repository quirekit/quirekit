import { Buffer } from "node:buffer";

/** @param type - Four-byte ICC type signature. @param length - Unpadded size. @returns Blank tagged data. */
function record(type: string, length: number): Buffer {
  const data = Buffer.alloc(length);
  data.write(type);
  return data;
}

/** @param x - First component. @param y - Second component. @param z - Third component.
 * @returns One XYZ value in ICC fixed-point units.
 */
function xyz(x: number, y: number, z: number): Buffer {
  const value = record("XYZ ", 20);
  [x, y, z].forEach((v, index) => value.writeUInt32BE(v, 8 + index * 4));
  return value;
}

/**
 * Create a small, self-contained ICC v2 display profile without any external profile data.
 * @param gray - Whether the fixture has only a gray channel.
 * @returns An ICC profile, sharing the same gamma curve across the three RGB channels.
 */
export function displayProfile(gray = false): Buffer {
  const desc = record("desc", 95), curve = record("curv", 14), notice = record("text", 13);
  desc.writeUInt32BE(5, 8);
  desc.write("Test", 12);
  notice.write("Test", 8);
  curve.writeUInt32BE(1, 8);
  curve.writeUInt16BE(563, 12);
  const tags = new Map([["desc", desc], ["wtpt", xyz(0xf6d6, 0x10000, 0xd32d)], ["cprt", notice]]);
  if (gray) tags.set("kTRC", curve);
  else {
    tags.set("rXYZ", xyz(28577, 14581, 912));
    tags.set("gXYZ", xyz(25239, 46983, 6364));
    tags.set("bXYZ", xyz(9374, 3972, 46785));
    for (const tag of ["rTRC", "gTRC", "bTRC"]) tags.set(tag, curve);
  }

  const offsets = new Map<Buffer, number>();
  let end = 132 + tags.size * 12;
  for (const value of tags.values()) if (!offsets.has(value)) {
    offsets.set(value, end);
    end += 4 * Math.ceil(value.length / 4);
  }
  const profile = Buffer.alloc(end);
  profile.writeUInt32BE(end);
  profile.writeUInt32BE(0x02100000, 8);
  profile.write(gray ? "mntrGRAYXYZ " : "mntrRGB XYZ ", 12);
  [2026, 1, 1].forEach((value, index) => profile.writeUInt16BE(value, 24 + index * 2));
  profile.write("acsp", 36);
  profile.set(tags.get("wtpt")!.subarray(8), 68);
  profile.writeUInt32BE(tags.size, 128);
  let position = 132;
  for (const [tag, value] of tags) {
    const offset = offsets.get(value)!;
    profile.write(tag, position);
    profile.writeUInt32BE(offset, position + 4);
    profile.writeUInt32BE(value.length, position + 8);
    profile.set(value, offset);
    position += 12;
  }
  return profile;
}
