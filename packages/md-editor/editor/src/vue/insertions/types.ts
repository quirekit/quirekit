/** What a host insertion receives while it collects its block. */
export interface MdHostInsertionContext {
  /** Aborted when the editor drops the insertion, such as after the target block was removed or the document replaced. */ readonly signal: AbortSignal;
}

/** Host block insertion offered beside the built-in ones in every insert menu, such as a reference to another document. */
export interface MdHostInsertion {
  /** Stable identity within this editor. */ readonly id: string;
  /** Visible and searchable name. */ readonly label: string;
  /** Icon name resolved by the current QuireIconProvider. */ readonly icon?: string;
  /** Menu group it joins; defaults to diagrams. */ readonly group?: "diagrams" | "references";
  /**
   * Collects the block, typically through a host dialog; the editor keeps the insertion point meanwhile.
   * @param context - Cancellation of the pending insertion.
   * @returns Complete Markdown block to insert, or null when the user cancelled.
   */
  readonly run: (context: MdHostInsertionContext) => Promise<string | null>;
}
