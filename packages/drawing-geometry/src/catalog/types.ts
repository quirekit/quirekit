import type { DrawingPresetName } from "../presets/types";

/** Localized entry; standard identity alone is persisted in the document. */
export type DrawingShapeCatalogItem = readonly [preset: DrawingPresetName, chinese: string, english: string];

/** Product group ordered for visual discovery. */
export interface DrawingShapeCatalogGroup {
  /** Stable category identity. */
  readonly id: string;
  /** Chinese and English category headings. */
  readonly label: readonly [string, string];
  /** Supported geometry entries in presentation order. */
  readonly items: readonly DrawingShapeCatalogItem[];
}
