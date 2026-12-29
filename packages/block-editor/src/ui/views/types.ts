/** Stable document-owned view with a control area outside contentDOM. */
export interface BlockViewSurface {
  /** Retained editor node. */ readonly dom: HTMLElement;
  /** Reproject permission after an editable-state transition. */ syncEditable?(): void;
  /** Release local state and notify removal. */ destroy(): void;
}

/** Retained portal with a subscription scoped to one view. */
export interface BlockViewEntry<Surface extends BlockViewSurface> {
  /** Identity independent of document position. */ readonly key: number;
  /** Document-owned editing surface. */ readonly surface: Surface;
  /** @param notify - Reproject visible view state. @returns Subscription cleanup. */
  subscribe(notify: () => void): () => void;
}
