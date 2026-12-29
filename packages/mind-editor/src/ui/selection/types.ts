import type { MindEditorMessageKey } from "../../locale/types";

/** One preset annotation color; undefined follows the theme. */
export interface MindEditorAnnotationColor {
  /** Six-digit color, or undefined for the theme accent. */ readonly value: string | undefined;
  /** Accessible name. */ readonly label: MindEditorMessageKey;
}
