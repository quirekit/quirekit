import type { Editor } from "@quirekit/core";
import { translateBlockText } from "../localization/text";
import { registerInlineContentHost, openSelectedInlineDate } from "./tasks";
import type { InlineContentRequest } from "./types";
import { validInlineDate } from "./value";

/** @param request - Original insertion or amendment. @param locale - Active UI language. @returns A valid initial day or an import warning. */
export function inlineDateDraft(request: InlineContentRequest, locale: string) {
  const date = validInlineDate(request.value) ? request.value : null;
  const error = request.kind === "date" && request.value && !date
    ? translateBlockText(locale, "原日期“{date}”无效，请重新选择", { date:request.value }) : "";
  return {date, error};
}

/**
 * @param editor - Canonical session.
 * @param open - Framework task surface.
 * @param busy - Reject repeated activation while a dialog already owns focus.
 * @returns Dispose the task channel and current mounted Enter binding.
 */
export function bindInlineContentHost(editor: Editor, open: (request: InlineContentRequest) => void, busy: () => boolean): () => void {
  const release = registerInlineContentHost(editor, open);
  let root: HTMLElement | undefined;
  /** @param event - Date activation is a UI action, before View's structural text-mutation guard. */
  function activate(event: KeyboardEvent): void {
    if (busy() || event.defaultPrevented || event.isComposing || event.keyCode === 229
      || event.key !== "Enter" || event.shiftKey || event.altKey || event.metaKey || event.ctrlKey
      || !editor.mountedView?.hasFocus()) return;
    if (openSelectedInlineDate(editor)) { event.preventDefault(); event.stopPropagation(); }
  }
  /** Releases the previous mounted input boundary. */
  function unbind(): void { root?.removeEventListener("keydown", activate, true); root = undefined; }
  /** Binds only to the current editor root; each key checks the selected atom in constant time. */
  function bind(): void { unbind(); root = editor.mountedView?.dom; root?.addEventListener("keydown", activate, true); }
  bind();
  editor.on("mount", bind); editor.on("unmount", unbind);
  return () => { release(); unbind(); editor.off("mount", bind); editor.off("unmount", unbind); };
}
