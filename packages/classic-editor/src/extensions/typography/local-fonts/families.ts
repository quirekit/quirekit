import { normalizeClassicFontFamily as key } from "@classic/shell/components/font-library/identity";
import type { LocalCatalog, LocalFace, LocalFamily } from "./types";

// Browsers may expose just one localized spelling. These pairs name the same
// family, unlike the fallback families used by the document layout policy.
const spellings = [
  ["SimSun", "宋体"], ["NSimSun", "新宋体"], ["SimHei", "黑体"], ["KaiTi", "楷体"],
  ["FangSong", "仿宋"], ["Microsoft YaHei", "微软雅黑"], ["DengXian", "等线"],
  ["PingFang SC", "苹方-简"], ["Songti SC", "宋体-简"], ["Heiti SC", "黑体-简"],
  ["Kaiti SC", "楷体-简"], ["STSong", "华文宋体"], ["STHeiti", "华文黑体"],
  ["STFangsong", "华文仿宋"], ["STKaiti", "华文楷体"], ["STZhongsong", "华文中宋"]
] as const;
const aliases = new Map(spellings.flatMap(pair => pair.map(name => [key(name), pair] as const)));

/**
 * Collects distinct faces once, retaining searchable names without reading font files.
 * @param faces - Metadata returned by the owner window.
 * @returns Sorted catalog with direct family names taking priority over alternate spellings.
 */
export function collectLocalFamilies(faces: readonly LocalFace[]): LocalCatalog {
  const grouped = new Map<string, { family: string; keywords: Set<string> }>();
  for (const face of faces) {
    const family = face.family.trim();
    if (!family || family.startsWith(".")) continue;
    const id = key(family);
    const row = grouped.get(id) ?? { family, keywords: new Set<string>() };
    row.keywords.add(family);
    if (face.fullName) row.keywords.add(face.fullName);
    if (face.postscriptName) row.keywords.add(face.postscriptName);
    grouped.set(id, row);
  }
  const names = new Map<string, LocalFamily>();
  const families: LocalFamily[] = [];
  for (const [id, { family, keywords }] of grouped) {
    const pair = aliases.get(id);
    for (const name of pair ?? []) keywords.add(name);
    const row = { family, ...(pair ? { chinese: pair[1] } : {}), keywords: [...keywords] };
    families.push(row);
    names.set(id, row);
  }
  // Never let a guessed translation hide an exact family from the browser.
  for (const row of families) {
    for (const name of aliases.get(key(row.family)) ?? []) {
      if (!names.has(key(name))) names.set(key(name), row);
    }
  }
  const compare = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });
  families.sort((a, b) => compare.compare(a.family, b.family));
  return { phase: "ready", families, names };
}
