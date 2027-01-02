/** Tour interface text. */
export interface Messages {
  /** Moves to the next step. */
  readonly next: string;
  /** Returns to the previous explanation. */
  readonly previous: string;
  /** Leaves the tour before its last step. */
  readonly skip: string;
  /** Ends the last step. */
  readonly done: string;
  /** Position in the tour. */
  readonly progress: (current: number, total: number) => string;
}

/** Simplified Chinese. */
export const zhCN: Messages = { next: "下一步", previous: "上一步", skip: "跳过", done: "完成", progress: (current, total) => `${current} / ${total}` };

/** English. */
export const en: Messages = { next: "Next", previous: "Back", skip: "Skip", done: "Done", progress: (current, total) => `${current} / ${total}` };
