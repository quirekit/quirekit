/** Maximum locally selected images in one import. */
export const workbookScanImageLimit = 4;
/** Maximum source bytes per image. */
export const workbookScanImageBytes = 6 * 1024 * 1024;
/** Maximum recognized rows per image. */
export const workbookScanRowLimit = 100;
/** Maximum distinct source or destination columns in a review. */
export const workbookScanColumnLimit = 32;
/** Maximum transcribed UTF-16 code units per header or cell. */
export const workbookScanCellLimit = 2048;
