import type { ArchiveFinding } from "../types";
import type { ArchiveDocumentPageAreas, ArchivePageArea } from "./types";

/**
 * Finds missing evidence that prevents choosing a document default without changing page semantics.
 * @param document - Native page-area evidence for one document.
 * @returns Located explanations for missing or ambiguous effective areas.
 */
export function archivePageAreaGaps(document: ArchiveDocumentPageAreas): ArchiveFinding[] {
  const findings: ArchiveFinding[] = [];
  if (!document.declared) findings.push({ path: document.path, note: "缺少唯一有效的 CommonData/PageArea。" });
  if (!document.pages.length) findings.push({ path: document.path, note: "没有可用于统计页面设置的页面。" });
  for (const page of document.pages) {
    if (!page.effective) findings.push({ path: page.path, note: "该页生效的 Area 或模板设置缺失、无效或不唯一。" });
  }
  return findings;
}

/**
 * Picks a most-used complete area, keeping a conforming default when its frequency is tied.
 * @param document - Native page-area evidence for one document.
 * @param derive - Allow the page-tree mode to supply a missing default during normalization only.
 * @returns Current default or earliest page-tree mode, once all required evidence is known.
 */
export function mostUsedArchivePageArea(document: ArchiveDocumentPageAreas, derive = false): ArchivePageArea | undefined {
  if (!document.declared && !derive) return undefined;
  const frequencies = new Map<string, { area: ArchivePageArea; count: number }>();
  for (const { effective } of document.pages) {
    if (!effective) return undefined;
    const found = frequencies.get(effective.key);
    if (found) found.count++;
    else frequencies.set(effective.key, { area: effective, count: 1 });
  }
  let best: { area: ArchivePageArea; count: number } | undefined;
  for (const group of frequencies.values()) {
    if (!best || group.count > best.count) best = group;
  }
  return best && (document.declared && frequencies.get(document.declared.key)?.count === best.count ? document.declared : best.area);
}
