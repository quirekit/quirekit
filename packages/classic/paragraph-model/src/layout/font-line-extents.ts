import type { WordFontLineExtents } from "./types";

/** Single-line height of an East Asian font as a multiple of its face box. */
const eastAsianLineScale = 1.3;

/** Share of the face box added below the baseline of an East Asian face. */
const eastAsianDescentShare = 0.15;

/** Family names written in CJK scripts are East Asian faces. */
const cjkScriptName = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;

/** Region tags used by pan-CJK families such as `Noto Serif SC`. */
const cjkRegionTag = /(?:^|[\s-])(?:SC|TC|HK|CN|JP|KR|CJK)(?:$|[\s-])/u;

/** Latin names of common faces that declare East Asian code pages. */
const eastAsianFamilies = new Set([
  "simsun", "nsimsun", "simsun-extb", "simhei", "kaiti", "kaiti_gb2312", "fangsong", "fangsong_gb2312",
  "dengxian", "dengxian light", "microsoft yahei", "microsoft yahei ui", "microsoft yahei light",
  "microsoft jhenghei", "microsoft jhenghei ui", "pmingliu", "mingliu", "mingliu_hkscs",
  "ms mincho", "ms pmincho", "ms gothic", "ms pgothic", "ms ui gothic", "meiryo", "meiryo ui",
  "yu gothic", "yu gothic ui", "yu mincho", "malgun gothic", "batang", "batangche", "gulim", "gulimche",
  "dotum", "dotumche", "gungsuh", "stsong", "stheiti", "stkaiti", "stfangsong", "stxihei", "stzhongsong",
  "songti sc", "songti tc", "heiti sc", "heiti tc", "kaiti sc", "kaiti tc", "hiragino sans gb",
  "hiragino sans", "hiragino mincho pron", "hiragino kaku gothic pron", "apple sd gothic neo",
  "source han sans", "source han serif", "lxgw wenkai"
]);

/** Windows vertical metrics of a font file, in its design units. */
interface WordFaceUnits {
  /** Design units per em. */
  readonly unitsPerEm: number;
  /** OS/2 Windows ascent. */
  readonly winAscent: number;
  /** OS/2 Windows descent, positive downward. */
  readonly winDescent: number;
}

/** Classic Windows Chinese faces: 256 units per em with a one-em Windows box. */
const gbFace: WordFaceUnits = { unitsPerEm: 256, winAscent: 220, winDescent: 36 };

/**
 * Font-file metrics of the most common Chinese faces, read from the Windows fonts.
 * Word rounds these faces in design units, which a browser's whole-pixel face box
 * cannot reproduce, and Office-only faces are often absent from the browser.
 */
const knownFaces = new Map<string, WordFaceUnits>([
  ...["simsun", "宋体", "nsimsun", "新宋体", "simhei", "黑体", "kaiti", "楷体", "fangsong", "仿宋"]
    .map((name) => [name, gbFace] as const),
  ...["dengxian", "等线", "dengxian light", "等线 light"]
    .map((name) => [name, { unitsPerEm: 2048, winAscent: 1659, winDescent: 475 }] as const),
  ...["microsoft yahei", "微软雅黑"]
    .map((name) => [name, { unitsPerEm: 2048, winAscent: 2167, winDescent: 536 }] as const),
  ...["microsoft jhenghei", "微軟正黑體"]
    .map((name) => [name, { unitsPerEm: 2048, winAscent: 2203, winDescent: 521 }] as const)
]);

/**
 * Applies Word's single-line extents to an East Asian face.
 *
 * Word gives a face that declares East Asian code pages a single line 1.3 times
 * its Windows box, truncated in design units, and puts 0.15 of the box below the
 * baseline. Known faces use their font-file units; other East Asian faces scale
 * the measured box. Canvas cannot read the OS/2 code-page bits, so the CSS font's
 * first family is classified by name. See
 * docs/research/word-east-asian-line-height-and-overflow-punctuation.zh-CN.md.
 *
 * @param font - CSS font shorthand of the measured run.
 * @param measured - Measured face ascent and descent in CSS pixels.
 * @returns Word single-line extents, or null for a face Word measures as-is.
 */
export function resolveWordFontLineExtents(font: string, measured: WordFontLineExtents): WordFontLineExtents | null {
  const parsed = readFontSizeAndFamily(font);
  if (parsed === null || !isEastAsianFamily(parsed.family)) return null;
  const face = knownFaces.get(parsed.family.toLowerCase());
  if (face !== undefined) {
    const box = face.winAscent + face.winDescent;
    const line = Math.trunc(box * eastAsianLineScale);
    const descent = Math.trunc(face.winDescent + box * eastAsianDescentShare);
    const scale = parsed.size / face.unitsPerEm;
    return { ascent: (line - descent) * scale, descent: descent * scale };
  }
  const box = measured.ascent + measured.descent;
  const descent = measured.descent + box * eastAsianDescentShare;
  return { ascent: box * eastAsianLineScale - descent, descent };
}

/**
 * Reports whether a family name denotes an East Asian face.
 *
 * @param family - Unquoted family name.
 * @returns Whether Word would scale the face's single line.
 */
export function isEastAsianFamily(family: string): boolean {
  return cjkScriptName.test(family) || cjkRegionTag.test(family) || eastAsianFamilies.has(family.toLowerCase());
}

/**
 * Reads the pixel size and first family of a CSS font shorthand.
 *
 * @param font - CSS font shorthand such as `bold 16px 宋体, SimSun, serif`.
 * @returns Size in CSS pixels and unquoted first family, or null without a pixel size.
 */
function readFontSizeAndFamily(font: string): { readonly size: number; readonly family: string } | null {
  const match = /(\d+(?:\.\d+)?)px(?:\/\S+)?\s+(.+)$/u.exec(font);
  const size = Number(match?.[1]);
  const family = match?.[2]?.split(",")[0]?.trim().replace(/^["']|["']$/gu, "");
  return family === undefined || family.length === 0 || !(size > 0) ? null : { size, family };
}
