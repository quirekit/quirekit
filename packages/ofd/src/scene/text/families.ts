import type { OFDSceneFont } from "../types";

/** Host font families that stand in for common Chinese document fonts, by the names documents use. */
const hostFamilies: readonly (readonly [RegExp, readonly string[], "serif" | "sans-serif"])[] = [
  [/^(宋体|新宋体|SimSun|NSimSun|STSong|Songti)/iu, ["SimSun", "Songti SC", "STSong"], "serif"],
  [
    /^(黑体|SimHei|STHeiti|Heiti)/iu,
    ["SimHei", "Heiti SC", "STHeiti", "PingFang SC"],
    "sans-serif"
  ],
  [/^(楷体|KaiTi|STKaiti|Kaiti)/iu, ["KaiTi", "Kaiti SC", "STKaiti"], "serif"],
  [/^(仿宋|FangSong|STFangsong)/iu, ["FangSong", "STFangsong"], "serif"],
  [/^(微软雅黑|Microsoft ?YaHei)/iu, ["Microsoft YaHei", "PingFang SC"], "sans-serif"],
  [/^PingFang ?SC/iu, ["PingFang SC"], "sans-serif"],
  [/^Hiragino ?Sans ?GB/iu, ["Hiragino Sans GB"], "sans-serif"],
  [/^Helvetica ?Neue/iu, ["Helvetica Neue", "Helvetica"], "sans-serif"],
  [/^(Times|TimesNewRoman)/iu, ["Times New Roman", "Times"], "serif"]
];

/**
 * Lists the host families to draw a font's text with when its own file is absent or unreadable: the declared names
 * first, then host fonts that commonly stand in for it, then a generic family.
 * @param font - Scene font.
 * @returns Ordered face names followed by the generic fallback.
 */
export function ofdSceneFontFamilies(font: OFDSceneFont): readonly string[] {
  const names = [font.name, ...(font.family ? [font.family] : [])];
  const match = hostFamilies.find(([pattern]) => names.some(name => pattern.test(name)));
  const generic = font.serif
    ? "serif"
    : (match?.[2] ??
      (/(song|宋|ming|明|serif|times|仿宋|楷|kai|fang)/iu.test(names.join(" "))
        ? "serif"
        : "sans-serif"));
  return [...new Set([...names, ...(match?.[1] ?? [])]), generic];
}
