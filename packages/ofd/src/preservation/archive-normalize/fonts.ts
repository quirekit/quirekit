import { digestOFDBytes } from "../../resources/digest";
import { catalogHansRegularDigest } from "../../text/font-subset/cff/embedding";
import { standaloneOFDFontFace } from "../../text/font-subset/collection";
import { detectSfntType, validateSfntTableDirectory } from "../../text/font-subset/sfnt";
import { applySourceEdits } from "../xml/edits";
import { ofdNamespace, parseSourceXml, sourceChildren } from "../xml/parse";
import type { SourceEdit } from "../xml/types";
import { append } from "./static-content/xml";

/**
 * Match the actual full or PostScript name, or the localized family of a regular face. Family-only
 * matches must not turn a normal drawing into bold or italic when a host enumerates a whole family.
 * @param data - Standalone TrueType or OpenType resource.
 * @param expected - Declared OFD FontName.
 * @returns Whether the physical name or a verified catalog identity matches the declaration.
 */
function matchesName(data: Uint8Array, expected: string): boolean {
  const tables = validateSfntTableDirectory(data), names = tables.get("name"), os = tables.get("OS/2");
  if (!names || names.length < 6 || !expected.trim() || !os || os.length < 64) return false;
  const upright = (os[62]! & 2) === 0 && (os[63]! & 33) === 0 && os[4]! * 256 + os[5]! === 400;
  const view = new DataView(names.buffer, names.byteOffset, names.byteLength);
  const count = view.getUint16(2), start = view.getUint16(4);
  if (start < 6 + count * 12 || start > names.length) return false;
  const decoder = new TextDecoder("utf-16be", { fatal: true });
  let hansRegular = false;
  for (let i = 6; i < 6 + count * 12; i += 12) {
    const platform = view.getUint16(i), encoding = view.getUint16(i + 2), id = view.getUint16(i + 6);
    if (platform !== 0 && !(platform === 3 && [0, 1, 10].includes(encoding))) continue;
    if (id !== 4 && id !== 6 && !(upright && (id === 1 || id === 16))) continue;
    const from = start + view.getUint16(i + 10), to = from + view.getUint16(i + 8);
    if (to > names.length || from === to) continue;
    const actual = decoder.decode(names.subarray(from, to));
    if (actual.trim().toLowerCase() === expected.trim().toLowerCase()) return true;
    if (id === 6 && actual === "NotoSansHans-Regular") hansRegular = true;
  }
  return expected === "Noto Sans Hans" && upright && hansRegular && digestOFDBytes(data) === catalogHansRegularDigest;
}

/**
 * Bind host-authorized fonts to their existing declarations in a normalized, single-document working
 * copy. No font ID or TextCode changes. Subsetting and final protected-byte checks remain mandatory.
 * @param entries - Private candidate members.
 * @param paths - Reachable standard structural parts, excluding attachments and unrelated XML.
 * @param fonts - Exact named standalone faces, keyed by existing resource ID.
 * @returns A new member map with each supplied program referenced exactly once.
 */
export function bindOFDArchiveFonts(entries: ReadonlyMap<string, Uint8Array>, paths: readonly string[],
  fonts: ReadonlyMap<string, Uint8Array>): Map<string, Uint8Array> {
  const output = new Map(entries), used = new Set<string>(), encoder = new TextEncoder();
  for (const path of paths) {
    const { root, text } = parseSourceXml(entries.get(path)!, path);
    if (root.namespace !== ofdNamespace || root.localName !== "Res") continue;
    const edits: SourceEdit[] = [];
    for (const group of sourceChildren(root, "Fonts")) for (const font of sourceChildren(group, "Font")) {
      const id = font.attributes.get("ID")?.value ?? "", input = fonts.get(id);
      if (!input) continue;
      const name = font.attributes.get("FontName")?.value ?? "";
      if (!/^[1-9]\d*$/u.test(id) || used.has(id) || sourceChildren(font, "FontFile").length) {
        throw new Error("补嵌字型要求唯一且未嵌入的字型声明。");
      }
      const localized: Readonly<Record<string, string>> = { "宋体": "SimSun", "新宋体": "NSimSun", "宋体-简": "Songti SC", "仿宋": "FangSong", "黑体": "SimHei", "楷体": "KaiTi" };
      const data = standaloneOFDFontFace(input, [name, localized[name] ?? name]);
      const type = detectSfntType(data);
      if (!type || data.length > 32 * 1024 * 1024 || !matchesName(data, name)) {
        throw new Error("无法确认补嵌字型名称与原声明一致：" + name);
      }
      const target = "ArchiveFonts/Font-" + id + "." + type;
      if (output.has(target)) throw new Error("补嵌字型路径冲突。");
      used.add(id);
      output.set(target, Uint8Array.from(data));
      edits.push(append(font, '<ofd:FontFile xmlns:ofd="' + ofdNamespace + '">/' + target + '</ofd:FontFile>'));
    }
    if (edits.length) output.set(path, encoder.encode(applySourceEdits(text, edits)));
  }
  if (used.size !== fonts.size) throw new Error("补嵌字型未找到对应的声明。");
  return output;
}
