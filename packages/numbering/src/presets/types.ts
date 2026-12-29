import type { NumberingLevel } from "../types";

/** One level of a built-in preset; lengths are twips. */
export interface NumberingPresetLevel extends Pick<NumberingLevel, "format" | "text" | "start" | "restartAfterLevel"> {
  /** What separates the marker from the text. */
  readonly suffix: "tab" | "space" | "nothing";
  /** Side of the marker that sits at the start of the first line. */
  readonly justification: "start" | "center" | "end";
  /** Indent of the paragraph's text. */
  readonly indent: number;
  /** Room before the text that holds the marker. */
  readonly hanging: number;
}

/** List style offered to users. */
export interface NumberingPreset {
  /** Identity that stays the same across products and versions. */
  readonly id: string;
  /** List family. */
  readonly kind: "ordered" | "bullet" | "task";
  /** `singleLevel` changes one level and has that level alone, written as level one; `multilevel` has all nine. */
  readonly scope: "singleLevel" | "multilevel";
  /** Levels from the top down. */
  readonly levels: readonly NumberingPresetLevel[];
}
