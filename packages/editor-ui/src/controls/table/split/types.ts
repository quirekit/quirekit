/** Model-neutral cell subdivision controls; ownership and validation stay with the consumer. */
export interface EditorUITableSplitPanelProps {
  /** Local row count draft, preserving invalid intermediate input. */ readonly rows: string;
  /** Local column count draft. */ readonly columns: string;
  /** Whether the current draft is accepted by the document model. */ readonly available: boolean;
  /** Whether interaction is blocked by host ownership or permissions. */ readonly disabled?: boolean;
  /** Current validation or commit failure, supplied by the model adapter. */ readonly feedback?: string;
  /** Translates stable shared labels. @param zh - Chinese copy. @param en - English copy. @returns Localized copy. */
  readonly label: (zh: string, en: string) => string;
}
