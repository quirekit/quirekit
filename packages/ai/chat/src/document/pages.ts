import type { AiChatReference, AiChatReferences } from "./types";

/** A shared one-based page picker. No document text or pictures are read when listing pages.
 * @param count - Current rendered or physical page count.
 * @param reveal - Navigate to a one-based page, if still present.
 * @param chinese - Language for links from tools.
 * @returns Bounded lookup and navigation.
 */
export function createAiChatPageReferences(count: () => number, reveal: (page: number) => boolean, chinese = true): AiChatReferences {
  /** @param page - One-based index. @param zh - Language. @returns Page link. */
  function pageLink(page: number, zh: boolean): AiChatReference {
    return { key: "page:" + page, label: zh ? `第 ${page} 页` : `Page ${page}` };
  }
  /** @param key - Stored page. @returns Valid page or undefined after deletion. */
  function resolve(key: string): AiChatReference | undefined {
    const page = Number(/^page:(\d+)$/u.exec(key)?.[1]);
    return page >= 1 && page <= count() ? pageLink(page, chinese) : undefined;
  }
  return {
    find(query, zh) {
      const normal = query.replace(/\s/gu, "");
      if (normal && !/^(?:第|page|p)?\d*页?$/iu.test(normal)) return [];
      const number = normal.match(/\d+/u)?.[0];
      const total = count();
      if (number) return +number > 0 && +number <= total ? [pageLink(+number, zh)] : [];
      return Array.from({ length: Math.min(12, total) }, (_, index) => pageLink(index + 1, zh));
    },
    resolve,
    locate: key => !!resolve(key) && reveal(Number(key.slice(5))),
    read(entry) {
      const input = entry.arguments;
      if ((entry.toolName !== "document_read" && entry.toolName !== "page_look") || !input || typeof input !== "object"
        || !("page" in input) || typeof input.page !== "number") return [];
      const page = resolve("page:" + input.page);
      return page ? [page] : [];
    }
  };
}
