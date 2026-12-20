/** Interface text of Cascader, supplied by the active language pack. */
export interface Messages {
  /** Accessible name of one browsing level, given the field label and its one-based depth. */
  readonly level: (label: string, depth: number) => string;
  /** Accessible name of the return action in a one-level view, given the open branch. */
  readonly back: (branch: string) => string;
}

/** Simplified Chinese. */
export const zhCN: Messages = { level: (label, depth) => `${label}第 ${depth} 级`, back: branch => `返回上一级：${branch}` };

/** English. */
export const en: Messages = { level: (label, depth) => `${label} level ${depth}`, back: branch => `Back from ${branch}` };
