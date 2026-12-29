import type { SourceBase } from "../../model/types";
import type { SourceAnnotationFile } from "../../structure/annotations/read";
import { escapeAnnotationText as escape } from "../../structure/annotations/write";
import { applySourceEdits } from "../../xml/edits";
import { ofdNamespace, parseSourceXml, sourceChildren } from "../../xml/parse";
import type { SourceEdit } from "../../xml/types";
import { transferMember } from "../attachments/members";
import type { StaticPlan } from "../static-content/types";

/**
 * Import each page annotation file separately. Numeric references in its native appearance
 * use the ordinary member mapping. Only known static parameters carry additional bindings.
 * @param plan - Primary document under construction.
 * @param child - Already frozen secondary source.
 * @param files - Annotation files in source order.
 * @param id - Source-local identifier mapping.
 * @param bookmarks - Disambiguated bookmark names.
 * @param paths - Relocation table of physical pages.
 * @param records - Destination annotation index records.
 */
export function relocateNotes(plan: StaticPlan, child: SourceBase, files: readonly SourceAnnotationFile[],
  id: (value: string) => string, bookmarks: ReadonlyMap<string, string>, paths: ReadonlyMap<string, string>, records: string[]): void {
  const pages = new Set(child.pages.map(page => Number(page.id)));
  const encoder = new TextEncoder();

  /** @param value - Source page reference. @returns The remapped page, never an unrelated object. */
  function pageId(value: string): string {
    if (!pages.has(Number(value))) throw new Error("注释引用的页面不在原文档内。");
    return id(value);
  }

  /** @param key - A frozen parameter name.
   * @param value - Its decoded text.
   * @returns Rebound local references or undefined for literal historical information.
   */
  function translated(key: string, value: string): string | undefined {
    if (key === "目标页面") return pageId(value);
    if (key === "目标书签") {
      const target = bookmarks.get(value);
      if (!target) throw new Error("链接注释的书签不在原文档内。");
      return target;
    }
    if (key === "目标位置") {
      const dest = JSON.parse(value);
      if (typeof dest?.PageID !== "string") throw new Error("链接注释的页面信息无效。");
      return JSON.stringify({ ...dest, PageID: pageId(dest.PageID) });
    }
    if (key === "视频封面") {
      const rows: unknown = JSON.parse(value);
      if (!Array.isArray(rows) || !rows.length) throw new Error("视频封面缺少原图元。");
      return JSON.stringify(rows.map(row => {
        if (!Array.isArray(row) || row.length !== 5 || row.some(item => typeof item !== "string") || !paths.has(row[0])) {
          throw new Error("视频封面与原文档页面不能对应。");
        }
        return [paths.get(row[0]), id(row[1]), id(row[2]), row[3], row[4]];
      }));
    }
  }

  for (const file of files) {
    const edits: SourceEdit[] = [];
    for (const note of sourceChildren(file.xml.root, "Annot")) {
      for (const group of sourceChildren(note, "Parameters")) {
        for (const field of sourceChildren(group, "Parameter")) {
          const text = translated(field.attributes.get("Name")?.value ?? "", field.text);
          if (text === undefined) continue;
          if (field.selfClosing || field.children.length) throw new Error("注释参数结构不完整。");
          edits.push({ start: field.contentAt, end: field.closeAt, value: escape(text) });
        }
      }
    }
    const xml = edits.length ? parseSourceXml(encoder.encode(applySourceEdits(file.xml.text, edits)), file.path) : file.xml;
    const path = transferMember(plan, child.entries, id, file.path, xml);
    records.push(`<ofd:Page xmlns:ofd="${ofdNamespace}" PageID="${pageId(file.pageId)}"><ofd:FileLoc>/${escape(path)}</ofd:FileLoc></ofd:Page>`);
  }
}
