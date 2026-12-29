import { QUIRE_LATIN_VERTICAL_METRIC_SAMPLE } from "@quirekit/layout/text";

const paragraphMarkEastAsianMetricSample = "字";

/**
 * Selects a paragraph-mark sample from its direct Word font-family role.
 *
 * @param fontFamily - Direct paragraph-mark family, or null when inherited.
 * @returns East Asian or Latin sample used only when the paragraph owns no text.
 */
export function resolveQuireParagraphMarkMetricSample(
  fontFamily: string | null | undefined
): string {
  if (fontFamily === null || fontFamily === undefined) {
    return QUIRE_LATIN_VERTICAL_METRIC_SAMPLE;
  }
  return /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u
    .test(fontFamily)
    || /(?:CJK|\bSC\b|\bTC\b|SimSun|SimHei|KaiTi|FangSong|Meiryo|Mincho|Gothic|Malgun|Batang|Dotum)/iu
      .test(fontFamily)
    ? paragraphMarkEastAsianMetricSample
    : QUIRE_LATIN_VERTICAL_METRIC_SAMPLE;
}
