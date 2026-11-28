/** EditBar interface text. */
export interface Messages {
  /** Keyboard toggle while the keyboard is hidden or a panel replaces it. */
  readonly keyboard: string;
  /** Keyboard toggle while the keyboard is showing. */
  readonly hideKeyboard: string;
  /** Trailing menu of low-frequency tasks. */
  readonly more: string;
}

/** Simplified Chinese. */
export const zhCN: Messages = { keyboard: "键盘", hideKeyboard: "收起键盘", more: "更多" };

/** English. */
export const en: Messages = { keyboard: "Keyboard", hideKeyboard: "Hide keyboard", more: "More" };
