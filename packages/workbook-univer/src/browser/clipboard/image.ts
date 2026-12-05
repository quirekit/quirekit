/** @param type - Browser clipboard media type. @returns Whether the workbook can read that raster. */
export function isGridClipboardImage(type: string): boolean {
  return type === "image/png" || type === "image/jpeg";
}

/** @param data - Typed workbook clipboard data. @param text - Native plain text. @param html - Native HTML.
 * @returns Whether an image should take precedence over the other representations in this transfer. */
export function preferGridClipboardImage(data: string, text: string, html: string): boolean {
  // Spreadsheet applications can include a screenshot alongside their actual cell data.
  return !data && !/[\t\r\n]/u.test(text) && !/<table\b/iu.test(html);
}
