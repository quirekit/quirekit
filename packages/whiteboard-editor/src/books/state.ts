import { bookMessages } from "./messages";
import type { FileAction, FileQuestion, FilesHost, FilesView } from "./types";

/** @param host - Account boundary. @param stop - Session shutdown.
 * @param release - Release any current journal. @returns Idempotent cleanup for unmount and logout. */
export function bindFileAccess(host: FilesHost, stop: AbortController, release: () => void) {
  const { options } = host;
  const close = () => {
    release();
    stop.abort();
  };
  const revoked = () => {
    close();
    host.dismiss();
  };
  if (options.access?.aborted) queueMicrotask(revoked);
  else options.access?.addEventListener("abort", revoked, { once: true, signal: stop.signal });

  return close;
}

/** @returns Empty state before the local catalog arrives. */
export function initialFiles(): FilesView {
  return {
    rows: [],
    search: { status: new Map(), hits: [], more: false, available: false },
    current: undefined,
    page: undefined,
    ready: false,
    busy: false,
    switching: false,
    error: "",
    question: undefined,
    filter: "",
    expanded: "",
    unreadable: false,
    status: "saved"
  };
}

/** @param host - Current display language and name. @param view - Current local page.
 * @param action - Requested action. @param entry - Confirmed catalog entry.
 * @returns The file name to prefill when the operation asks for one. */
export function suggestedName(host: FilesHost, view: FilesView, action: FileAction, entry: FileQuestion["entry"]) {
  return action === "new"
    ? bookMessages(host.locale).untitled
    : action === "snapshot"
    ? host.title
    : action === "rescue"
    ? view.page?.info.title || entry?.title
    : action === "rename" || action === "copy"
    ? entry?.title
    : undefined;
}

/** @param locale - UI language. @param cause - Original storage error. @param writing - Distinguish a rejected save from a damaged import.
 * @returns Safe user-visible next step. */
export function fileFeedback(locale: string, cause: unknown, writing = false): string {
  const t = bookMessages(locale);
  const reason = cause instanceof Error ? cause.message : "";
  if (reason === "search-conflict" || reason === "stale-search-hit") return t.stale;
  if (reason.endsWith("-conflict") || (reason.endsWith("-missing") && writing)) return t.conflict;
  if (reason.endsWith("-too-large")) return t.capacity;
  if (reason === "editing" || reason.includes("输入")) return t.changed;
  return writing || cause instanceof DOMException ? t.storage : t.damaged;
}
