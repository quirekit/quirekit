import type { EditorSignatureReviewEntry } from "./types";

/** @param locale - Host language. @returns Labels shared by the list, its controls and evidence groups. */
export function signatureReviewText(locale?: string) {
  const en = locale === "en";
  return {
    empty: en ? "No signatures in this document" : "文档没有签名",
    overview: en ? "Signature overview" : "验签总览",
    previous: en ? "Previous signature" : "上一个签名",
    next: en ? "Next signature" : "下一个签名",
    list: en ? "Signatures" : "签名列表",
    /** @param name - Signer label. @param title - Group title. @returns Accessible name of a single group. */
    group(name:string, title:string) { return en ? title+" · "+name : name+"的"+title; }
  };
}

/** @param entries - Identity and host findings in document order.
 * @returns Stable accordion data for the lifetime of the same report. Navigation never changes document state.
 */
export function signatureReviewList(entries: readonly EditorSignatureReviewEntry[]) {
  const cards = entries.map((entry,index) => ({value:entry.key,title:entry.title,entry,index}));
  const byKey = new Map(cards.map(card => [card.value,card]));
  return {
    cards, byKey,
    /** @param keys - Expanded card keys. @returns Index or undefined after collapse. */
    selection(keys: readonly string[]) { return keys.length ? byKey.get(keys[0]!)?.index : undefined; },
    /** @param index - Host selection. @returns Matching accordion state for the current revision. */
    expanded(index: number | undefined) {
      const card = index === undefined ? undefined : cards[index];
      return card ? [card.value] : [];
    },
    /** @param index - Current card. @param delta - Previous or next.
     * @returns The next document position, wrapping in either direction.
     */
    step(index: number | undefined, delta: -1 | 1) {
      if (!cards.length) return;
      const current = index !== undefined && cards[index] ? index : delta > 0 ? -1 : 0;
      return (current + delta + cards.length) % cards.length;
    }
  };
}

/** @param list - Mounted scroll owner, when available. @param index - Card selected by the stepper. */
export function revealSignatureCard(list: HTMLElement | null | undefined, index: number): void {
  list?.querySelector('[data-signature-index="' + index + '"]')?.scrollIntoView({block:"nearest"});
}
