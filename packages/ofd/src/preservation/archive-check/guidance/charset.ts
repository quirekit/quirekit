import { inspectOFDFont } from "../../../text/font-evidence/read";
import type { ArchiveFacts } from "../facts";
import type { ArchiveFinding } from "../types";

let repertoire: Set<string> | undefined;

/** @returns BMP characters decoded by the runtime's GB 18030 tables, or no evidence. */
function bmpRepertoire(): Set<string> | undefined {
  if (repertoire) return repertoire;
  const decoder = new TextDecoder("gb18030");
  const pairs = new Uint8Array(126 * 190 * 2), quads = new Uint8Array(39420 * 4);
  let index = 0;
  for (let first = 0x81; first <= 0xfe; first++) for (let last = 0x40; last <= 0xfe; last++) {
    if (last === 0x7f) continue;
    pairs[index++] = first;
    pairs[index++] = last;
  }
  for (let n = 0; n < quads.length / 4; n++) {
    quads[4 * n] = 0x81 + Math.floor(n / 12600);
    quads[4 * n + 1] = 0x30 + Math.floor(n / 1260) % 10;
    quads[4 * n + 2] = 0x81 + Math.floor(n / 10) % 126;
    quads[4 * n + 3] = 0x30 + n % 10;
  }
  const decoded = decoder.decode(pairs) + decoder.decode(quads);
  if (decoded.length !== pairs.length / 2 + quads.length / 4) return;
  repertoire = new Set(decoded);
  repertoire.delete("\ufffd");
  return repertoire;
}

/** @param character - One Unicode scalar. @returns Whether a GB 18030 decoding maps to it. */
function mapped(character: string): boolean {
  const code = character.codePointAt(0)!;
  if (code < 128) return true;
  if (code <= 0xffff) return bmpRepertoire()?.has(character) ?? false;
  const n = code - 0x10000 + 189000;
  const bytes = Uint8Array.of(0x81 + Math.floor(n / 12600), 0x30 + Math.floor(n / 1260) % 10,
    0x81 + Math.floor(n / 10) % 126, 0x30 + n % 10);
  return new TextDecoder("gb18030", { fatal: true }).decode(bytes) === character;
}

/** @param facts - Declared fonts in the receiving package.
 * @param byFont - Actual distinct scalars, including clipped text.
 * @returns Characters lacking mapping evidence, without changing Charset declarations.
 */
export function characterFindings(facts: ArchiveFacts, byFont: ReadonlyMap<number, Set<string>>) {
  const missing: ArchiveFinding[] = [];
  const unknown: string[] = [];
  const fonts = new Map(facts.fonts.map(font => [Number(font.id), font]));
  for (const [id, characters] of byFont) {
    const font = fonts.get(id);
    if (!font?.file || facts.docBodies !== 1) { unknown.push(font?.path ?? "字型 " + id); continue; }
    try {
      const values = [...characters], glyphs = inspectOFDFont(font.file, values.join("")).glyphs;
      for (const [i, character] of values.entries()) {
        if (!mapped(character) || !glyphs[i]) {
          missing.push({ path: font.path ?? font.documentPath, note: "字型 " + id + " 的 U+" + character.codePointAt(0)!.toString(16).toUpperCase() + " 缺少映射" });
          break;
        }
      }
    } catch { unknown.push(font.path ?? font.documentPath); }
  }
  return { missing, unknown };
}
