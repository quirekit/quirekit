/**
 * Derives the editable label without changing the stored filename.
 * @param filename - Current name accepted by the product.
 * @param extension - Optional final suffix including its leading dot.
 * @returns The visible part of the name with its original case.
 */
export function documentTitle(filename: string, extension?: string): string {
  return extension && filename.toLowerCase().endsWith(extension.toLowerCase())
    ? filename.slice(0, -extension.length)
    : filename;
}
