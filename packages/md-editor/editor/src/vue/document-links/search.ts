import type { MdDocumentLink, MdDocumentLinkSource } from "../../commands/types";
import { resolveMdMentions } from "../mentions/provider";

/**
 * @param source - Optional host document provider.
 * @param query - Current committed text, including an empty query for suggestions.
 * @param publish - Results or a request-in-progress signal.
 * @returns Cancels the pending timer and aborts stale responses when query or document changes.
 */
export function searchMdDocuments(source:MdDocumentLinkSource | undefined,query:string,
  publish:(results:readonly MdDocumentLink[] | null) => void) {
  if (!source) { publish([]); return; }
  publish(null);
  const controller = new AbortController();
  const timer = setTimeout(async () => {
    const { signal } = controller;
    try {
      const found = await resolveMdMentions(source,{query,signal});
      if (!signal.aborted) publish(found);
    } catch { if (!signal.aborted) publish([]); }
  },150);
  return () => { clearTimeout(timer); controller.abort(); };
}

/**
 * @param results - Latest document results.
 * @returns UI choices and the source-preserving destination edit for a given selection.
 */
export function mdDocumentChoices(results:readonly MdDocumentLink[]) {
  const items = results.map(item => ({value:item.id,label:item.label,...(item.description ? {description:item.description} : {})}));
  /** @param id - Host identity. @param label - Author text, or undefined for locked labels. @returns Fill-in values for one recognized choice. */
  function select(id:string | null | undefined,label:string | undefined) {
    const item = id && results.find(result => result.id === id);
    if (item) return {url:item.url,...(label !== undefined && !label.trim() ? {label:item.label} : {})};
  }
  return {items,select};
}
