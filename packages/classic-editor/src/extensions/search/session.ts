import { shallowReactive } from "vue";
import type { QuireEditor } from "@quirekit/core";
import type { ClassicSearchMode } from "./types";

import { createClassicSearchDraft, openClassicSearchDraft } from "./draft";

/** Root-local bridge between search triggers and the floating search panel. */
export class ClassicSearchSession {
  /** Panel-visible state shared by every trigger and the mounted panel. */
  readonly state = shallowReactive(createClassicSearchDraft());

  private hosts = 0;
  private returnFocus: HTMLElement | null = null;

  /**
   * Registers a mounted panel host; triggers fall through while none exists.
   *
   * @returns Cleanup for this host.
   */
  attach(): () => void {
    this.hosts += 1;
    let attached = true;
    return () => {
      if (!attached) return;
      attached = false;
      this.hosts -= 1;
      if (this.hosts === 0) this.state.open = false;
    };
  }

  /**
   * Opens the panel, or refocuses it in the requested mode.
   *
   * @param editor - Editor whose selection may prefill the query.
   * @param mode - Requested panel mode.
   * @param ownerDocument - Document whose focused element regains focus on close.
   * @returns Whether a panel host accepted the request.
   */
  open(editor: QuireEditor, mode: ClassicSearchMode, ownerDocument: Document): boolean {
    if (this.hosts === 0) return false;
    if (!this.state.open) {
      const activeElement = ownerDocument.activeElement;
      this.returnFocus = activeElement instanceof HTMLElement ? activeElement : null;
    }
    Object.assign(this.state, openClassicSearchDraft(editor, this.state, mode));
    return true;
  }

  /** Closes the panel and returns focus to where the user opened it. */
  close(): void {
    if (!this.state.open) return;
    this.state.open = false;
    const target = this.returnFocus;
    this.returnFocus = null;
    if (target?.isConnected) target.focus({ preventScroll: true });
  }
}

const sessions = new WeakMap<QuireEditor, ClassicSearchSession>();

/**
 * Resolves the search session owned by one editor.
 *
 * @param editor - Editor instance.
 * @returns Stable session.
 */
export function getClassicSearchSession(editor: QuireEditor): ClassicSearchSession {
  let session = sessions.get(editor);
  if (session === undefined) {
    session = new ClassicSearchSession();
    sessions.set(editor, session);
  }
  return session;
}
