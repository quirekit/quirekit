/** Tabs interface text. */
export interface Messages {
  /** Accessible name of the close button of one tab. */
  readonly close: (label: string) => string;
}

/** Simplified Chinese. */
export const zhCN: Messages = { close: label => `关闭“${label}”` };

/** English. */
export const en: Messages = { close: label => `Close ${label}` };
