import type { SourceBase } from "../model/types";
import { readArchivePageAreaDocuments } from "./page-area/read";
import { archivePageAreaGaps, mostUsedArchivePageArea } from "./page-area/selection";
import type { ArchiveFinding } from "./types";

/**
 * Checks the document default against complete effective settings and locates safe duplicate page areas.
 * @param base - Immutable source graph with the current page order and package XML.
 * @returns Evidence about document defaults and pages that can omit their area.
 */
export function readArchivePageAreas(base: SourceBase) {
  const result = {
    defaultMismatch: [] as ArchiveFinding[],
    defaultUnverified: [] as ArchiveFinding[],
    repeated: [] as ArchiveFinding[],
    omissionUnverified: [] as ArchiveFinding[]
  };
  for (const document of readArchivePageAreaDocuments(base)) {
    const selected = mostUsedArchivePageArea(document);
    if (!selected) result.defaultUnverified.push(...archivePageAreaGaps(document));
    else if (selected.key !== document.declared?.key) {
      result.defaultMismatch.push({ path: document.path, note: "另有完整页面设置用于更多页面。" });
    }
    for (const { path, own, template } of document.pages) {
      if (own === null) continue;
      if (!own || !document.declared) {
        result.omissionUnverified.push({ path, note: "无法比较页内设置与文档默认设置。" });
      } else if (own.key === document.declared.key) {
        if (template === undefined) {
          result.omissionUnverified.push({ path, note: "无法核对省略 Area 后继承的设置。" });
        } else if (template === null || template.key === own.key) {
          result.repeated.push({ path, note: "省略 Area 后仍继承相同的设置。" });
        }
      }
    }
  }
  return result;
}
