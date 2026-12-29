/** Name of the channel on which callback pages send their address back to the editor. */
export const storageAuthorizationChannel = "quirekit-storage-authorization";

/** Message a callback page sends. */
export interface StorageAuthorizationMessage {
  /** Full address of the callback page, with the answer of the storage in its query. */
  readonly url: string;
}

/**
 * Returns the page to serve at the registered callback address. It hands its address to the editor page
 * of the same origin through a `BroadcastChannel`, which keeps working when the authorization pages cut the
 * link between the popup and its opener, then closes itself.
 *
 * @param title - Text shown while the window closes.
 * @returns A complete HTML document.
 */
export function storageAuthorizationCallbackPage(title = "授权完成，可以关闭此窗口。"): string {
  const text = title.replace(/[&<>"]/gu, character => `&#${character.charCodeAt(0)};`);
  return [
    "<!doctype html>",
    "<html><head><meta charset=\"utf-8\"><meta name=\"referrer\" content=\"no-referrer\">",
    `<title>${text}</title></head><body><p>${text}</p><script>`,
    `new BroadcastChannel(${JSON.stringify(storageAuthorizationChannel)}).postMessage({ url: location.href });`,
    "history.replaceState(null, \"\", location.pathname);",
    "setTimeout(() => window.close(), 300);",
    "</script></body></html>"
  ].join("");
}
