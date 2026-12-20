// Geometry fixtures use an explicit 4 px inset (60 twips). A plain Word
// table inherits different horizontal and vertical margins from Normal Table.
const inset = { value: 60, unit: "dxa" } as const;

/** Authored margins for tests that require a fixed text width or row height. */
export const fourPixelCellMargins = { top: inset, right: inset, bottom: inset, left: inset } as const;
