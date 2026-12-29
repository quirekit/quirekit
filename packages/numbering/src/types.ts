import type { NumberFormat, NumberLanguage } from "./formats";

/** The part of a list level that decides its number and marker text; editors keep the rest, such as fonts and indentation. */
export interface NumberingLevel {
  /** Number format, or `bullet` when the text is a literal character. */
  readonly format: NumberFormat | "bullet";
  /** Expression of a `custom` format, such as `001, 002, 003, ...`. */
  readonly customFormat?: string | undefined;
  /** Languages of formats that spell numbers out. */
  readonly language?: NumberLanguage | undefined;
  /** Marker template: `%1` to `%9` stand for the numbers of the levels; a bullet's literal character. */
  readonly text: string;
  /** First number of the level. */
  readonly start: number;
  /** Zero-based level: it and every level above restart this one. `null` never restarts; omitted means the level just above. */
  readonly restartAfterLevel?: number | null | undefined;
  /** Whether the template shows every number in decimal digits. */
  readonly isLegal?: boolean | undefined;
}

/** Levels of a list by zero-based index, as an array or a record; missing ones are undefined. */
export type NumberingLevels = Readonly<Record<number, NumberingLevel | undefined>>;

/** Current number of each level by zero-based index; undefined before the level's first number. */
export type LevelCounters = readonly (number | undefined)[];
