import type { EditorUITableStylePreview, EditorUITableStylePreviewSegment } from "./types";

/** De-duplicates shared sample edges, preserving the heavier resolved stroke.
 * @param preview - Host-resolved sample. @returns SVG segments in a 120 × 72 coordinate system. */
export function createEditorUITableStyleSegments(preview: EditorUITableStylePreview): readonly EditorUITableStylePreviewSegment[] {
  const width = 120 / preview.columns, height = 72 / preview.rows;
  const segments = new Map<string, EditorUITableStylePreviewSegment>();
  for (const cell of preview.cells) {
    const x = cell.column * width, y = cell.row * height;
    const sides = [
      ["h", cell.row, cell.column, cell.borders.top, `M ${x} ${y} H ${x + width}`],
      ["h", cell.row + 1, cell.column, cell.borders.bottom, `M ${x} ${y + height} H ${x + width}`],
      ["v", cell.row, cell.column, cell.borders.left, `M ${x} ${y} V ${y + height}`],
      ["v", cell.row, cell.column + 1, cell.borders.right, `M ${x + width} ${y} V ${y + height}`]
    ] as const;
    for (const [axis, row, column, border, d] of sides) {
      if (border === null) continue;
      const key = `${axis}:${row}:${column}`, current = segments.get(key);
      if (!current || border.width > current.width) segments.set(key, { key, d, ...border });
    }
  }
  return [...segments.values()];
}

/** @param preview - Host-resolved sample. @returns Background, text and collapsed border paths in paint order. */
export function editorUITableStyleDrawing(preview: EditorUITableStylePreview) {
  const width = 120 / preview.columns, height = 72 / preview.rows;
  const cells = preview.cells.map(cell => ({
    key: cell.row + "-" + cell.column,
    x: cell.column * width, y: cell.row * height,
    fill: cell.fill, strokeWidth: cell.bold ? 3 : 1.5,
    d: `M ${cell.column * width + 4} ${cell.row * height + height / 2} h ${width - 10}`
  }));
  return { cells, width, height, segments: createEditorUITableStyleSegments(preview) };
}
