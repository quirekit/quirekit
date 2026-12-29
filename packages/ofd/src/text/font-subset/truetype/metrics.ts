import { view } from "./repack";

/**
 * Make a nameless post 3.0 header for a proven upright face. OFD decorations are
 * separate graphics, so the new underline suggestions never move existing ink.
 * @param tables - Existing tables with no post record.
 * @param count - Source glyph count.
 * @returns Exactly the required post header, without invented glyph names.
 */
export function uprightPost(tables: ReadonlyMap<string, Uint8Array>, count: number): Uint8Array {
  const head = tables.get("head"), os = tables.get("OS/2"), hhea = tables.get("hhea"), metrics = tables.get("hmtx");
  if (!head || head.length < 54 || !os || os.length < 78 || !hhea || hhea.length < 36 || !metrics) {
    throw new Error("缺少 post，无法核验字型的原始度量。");
  }
  const flags = view(os).getUint16(62), horizontal = view(hhea);
  if ((flags & 0x201) || (view(head).getUint16(44) & 2) || horizontal.getInt16(18) <= 0 || horizontal.getInt16(20) !== 0) {
    throw new Error("缺少 post，无法核验字型是否直立。");
  }
  const thickness = view(os).getInt16(26), units = view(head).getUint16(18);
  const long = horizontal.getUint16(34);
  if (units < 16 || units > 16384 || thickness <= 0 || thickness >= units || !long || long > count
    || metrics.length < 2 * (count + long)) throw new Error("缺少 post，无法核验字宽或下划线建议值。");

  // hmtx reuses the final advance for all remaining side bearings.
  const widths = view(metrics), first = widths.getUint16(0);
  let fixed = true;
  for (let i = 1; i < long; i++) {
    if (widths.getUint16(i * 4) !== first) fixed = false;
  }
  const data = new Uint8Array(32), post = view(data);
  post.setUint32(0, 0x00030000);
  post.setInt16(8, -thickness);
  post.setInt16(10, thickness);
  post.setUint32(12, fixed ? 1 : 0);
  return data;
}
