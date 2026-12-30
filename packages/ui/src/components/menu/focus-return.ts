/** Returns focus to where it was before a menu that has no trigger element, such as one opened at the pointer. */
export interface QuireKitMenuFocusReturn {
  /**
   * Remembers the focused element as the menu opens, before the menu takes focus.
   * @param document - Document the menu opens in.
   */
  readonly open: (document: Document | undefined) => void;
  /** Puts focus back once the menu has closed, unless something else, such as a dialog, has taken it. */
  readonly close: () => void;
}

/**
 * Lets a command keep the focus it gave to an editor or dialog while its menu was closing.
 * @returns The element that already took focus, or null to return to the menu's own opener.
 */
export function claimedMenuFocus(): HTMLElement | null {
  const active = typeof document === "undefined" ? null : document.activeElement;
  return active && active !== document.body && active.closest("[role=menu]") === null ? active as HTMLElement : null;
}

/** @returns Focus memory for one menu. */
export function createMenuFocusReturn(): QuireKitMenuFocusReturn {
  let owner: HTMLElement | null = null;
  return {
    open(document) {
      const active = document?.activeElement;
      owner = active instanceof HTMLElement && active !== document!.body && active.closest("[role=menu]") === null ? active : null;
    },
    close() {
      const target = owner;
      owner = null;
      if (target === null) return;
      const document = target.ownerDocument;
      // Wait for the menu to give up focus; an action that opened a dialog keeps the dialog focused.
      document.defaultView?.setTimeout(() => {
        const active = document.activeElement;
        if (!target.isConnected || active !== null && active !== document.body && active.closest("[role=menu]") === null) return;
        target.focus({ preventScroll: true });
      }, 0);
    }
  };
}
