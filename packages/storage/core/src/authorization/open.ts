import { StorageError } from "../errors.js";
import { storageAuthorizationChannel } from "./channel.js";
import type { StorageAuthorizationMessage } from "./channel.js";
import type { StorageAuthorizationOptions, StorageAuthorizationWindow } from "./types.js";

/** Time a closed window still gets for its message, which is sent just before it closes. */
const closeGrace = 1500;

/**
 * Opens a popup centred on the current window.
 *
 * @param url - Page to show.
 * @returns The popup, or null when it was blocked.
 */
function openPopup(url: string): StorageAuthorizationWindow | null {
  const width = 720;
  const height = 760;
  const left = Math.max(0, window.screenX + (window.outerWidth - width) / 2);
  const top = Math.max(0, window.screenY + (window.outerHeight - height) / 2);
  return window.open(url, "quirekit-storage-authorization", `popup,width=${width},height=${height},left=${left},top=${top}`);
}

/**
 * Checks whether an address is an answer at the registered callback address.
 *
 * @param url - Address sent by a callback page.
 * @param redirectUri - Registered callback address.
 * @returns The query of the answer, or undefined for any other address.
 */
function answerAt(url: string, redirectUri: string): URLSearchParams | undefined {
  if (!URL.canParse(url)) return undefined;
  const answer = new URL(url);
  const expected = new URL(redirectUri);
  return answer.origin === expected.origin && answer.pathname === expected.pathname ? answer.searchParams : undefined;
}

/**
 * Lets the user grant access in the storage's own page and returns its answer. Call it from a user
 * gesture before any other network request, or browsers block the popup.
 *
 * @param options - Authorization page, callback address, state and cancellation.
 * @returns Query parameters of the answer, such as `code`.
 */
export function openStorageAuthorization(options: StorageAuthorizationOptions): Promise<URLSearchParams> {
  // Listen before opening, so that no answer can arrive unheard.
  const channel = new BroadcastChannel(storageAuthorizationChannel);
  const popup = (options.open ?? openPopup)(options.url);
  if (popup === null) {
    channel.close();
    return Promise.reject(new StorageError("unauthenticated", "The browser blocked the authorization window."));
  }
  return new Promise<URLSearchParams>((resolve, reject) => {
    let closedAt: number | undefined;
    const finish = (outcome: () => void): void => {
      clearInterval(poll);
      clearTimeout(timer);
      options.signal?.removeEventListener("abort", aborted);
      channel.close();
      if (!popup.closed) popup.close();
      outcome();
    };
    const aborted = (): void => finish(() => reject(new StorageError("aborted", "Authorization was cancelled.")));
    channel.onmessage = (event: MessageEvent<StorageAuthorizationMessage>) => {
      const answer = answerAt(String(event.data?.url ?? ""), options.redirectUri);
      if (answer === undefined || answer.get("state") !== options.state) return;
      const refusal = answer.get("errno") ?? answer.get("error");
      if (refusal === null) finish(() => resolve(answer));
      else finish(() => reject(new StorageError("unauthenticated", `The storage refused the authorization (${refusal}).`)));
    };
    // A closed window means the user gave up, unless its message is still on the way.
    const poll = setInterval(() => {
      if (!popup.closed) return;
      closedAt ??= Date.now();
      if (Date.now() - closedAt >= closeGrace) finish(() => reject(new StorageError("unauthenticated", "The authorization window was closed.")));
    }, 250);
    const timer = setTimeout(() => finish(() => reject(new StorageError("unauthenticated", "The authorization took too long."))), options.timeout ?? 600_000);
    if (options.signal?.aborted) aborted();
    else options.signal?.addEventListener("abort", aborted, { once: true });
  });
}
