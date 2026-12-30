import { attributeValue, directText, walkElements } from "../xml/query";
import { documentOf, reportClause, type ClauseContext, type IssueSite } from "./context";

/**
 * Checks consistency the schemas cannot express and readers have tripped over.
 *
 * - `TextCode` escapes `\XXXX` only characters XML cannot carry: readers show
 *   other escapes literally (table 45 and current practice, see reader-compatibility).
 * - Bookmark names are unique within a document (table 10), and every jump to a
 *   bookmark names one that exists (table 53).
 *
 * @param context - Clause context.
 */
export function checkConsistency(context: ClauseContext): void {
  const bookmarks = new Map<string, Map<string, IssueSite>>();
  const jumps: { readonly document: string; readonly name: string; readonly site: IssueSite }[] =
    [];

  for (const { part, root } of context.parts) {
    const document = documentOf(context.documents, part) ?? "";
    walkElements(root, (element, path, ancestors) => {
      const site = { part, path, element, ancestors };
      if (element.local === "TextCode") {
        checkEscapes(context, site, directText(element));
      }

      const name = attributeValue(element, "Name");

      if (element.local !== "Bookmark" || name === undefined) {
        return;
      }
      if (ancestors.at(-1)?.local === "Goto") {
        jumps.push({ document, name, site });
        return;
      }

      const declared = bookmarks.get(document) ?? new Map<string, IssueSite>();
      bookmarks.set(document, declared);

      if (declared.has(name)) {
        reportClause(
          context,
          site,
          "bookmark-duplicate",
          "Bookmarks/Bookmark@Name",
          "7.5 表 10",
          `书签名 "${name}" 重复`
        );
      } else {
        declared.set(name, site);
      }
    });
  }
  for (const { document, name, site } of jumps) {
    if (!bookmarks.get(document)?.has(name)) {
      reportClause(
        context,
        site,
        "goto-bookmark-unresolved",
        "Goto/Bookmark@Name",
        "14.2 表 53",
        `跳转的目标书签 "${name}" 不存在`
      );
    }
  }
}

/**
 * Reports `\XXXX` escapes of characters XML can carry directly.
 *
 * @param context - Clause context.
 * @param site - The `TextCode` element.
 * @param text - Decoded XML text of the element.
 */
function checkEscapes(context: ClauseContext, site: IssueSite, text: string): void {
  for (const match of text.matchAll(/\\([0-9A-Fa-f]{4})/gu)) {
    const hex = match[1]!;
    const code = Number.parseInt(hex, 16);
    // Only an ambiguous literal backslash requires an escape even in XML.
    const end = match.index + match[0].length;
    if (code === 0x5c && /^[0-9A-Fa-f]{4}$/u.test(text.slice(end, end + 4))) {
      continue;
    }
    const xmlCarries =
      code === 0x9 ||
      code === 0xa ||
      code === 0xd ||
      (code >= 0x20 && code <= 0xd7ff) ||
      (code >= 0xe000 && code <= 0xfffd);

    if (!xmlCarries) {
      continue;
    }

    reportClause(
      context,
      site,
      "textcode-escape",
      `${site.ancestors.at(-1)?.local ?? ""}/TextCode#escape`,
      "11.2 表 45（通行做法）",
      `TextCode 把 XML 能直接承载的字符 U+${hex.toUpperCase()} 写成 \\${hex}，阅读器会按字面显示`
    );
    return;
  }
}
