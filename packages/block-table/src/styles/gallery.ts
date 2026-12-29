import type { Editor } from "@quirekit/core";
import { createWordTableStylePreview, resolveWordTableStyleRegistry, installWordTableStyleDefinition, type WordTableStylePreview } from "@quirekit/classic-table-model";
import type { BlockTableTarget } from "../ui/types";
import { blockTableStyleChoices, blockTableStyleIds, blockTableStyleRegistry } from "./presets";
import { readBlockTableLook } from "./commands";

/** @param editor - Active schema. @param target - Captured range. @returns Same registry and look used to accept a table style. */
export function blockTableGallery(editor: Editor, target: BlockTableTarget) {
  const table = target.doc.nodeAt(target.tablePos)!;
  const look = readBlockTableLook(table);
  const selected = blockTableStyleChoices.find(item => blockTableStyleIds[item.value] === table.attrs.tableStyle)?.value
    ?? (table.attrs.tableStyle === "TableGrid" ? "grid" : null);
  let registry = resolveWordTableStyleRegistry(target.doc.attrs.wordTableStyleRegistry);
  for (const definition of Object.values(blockTableStyleRegistry.styles)) {
    if (!registry.styles[definition.id]) registry = installWordTableStyleDefinition(registry, definition);
  }
  const previews = new Map(blockTableStyleChoices.map(item => [item.value, createWordTableStylePreview(editor.schema,
    registry, blockTableStyleIds[item.value], { ...look, bandedRows: item.value === "banded" }, 4, 3)]));
  return {previews,look,selected};
}

/** @param preview - Canonical four-row preview. @returns Cell positions and visible border paths in the shared miniature. */
export function blockTablePreviewCells(preview: WordTableStylePreview) {
  return preview.cells.map(cell => {
    const x = cell.column * 32, y = cell.row * 16;
    const edges = Object.entries(cell.borders).flatMap(([edge,border]) => {
      if (!border || border.style === "nil" || border.style === "none") return [];
      return [edge === "top" ? "M"+x+" "+y+"h32" : edge === "bottom" ? "M"+x+" "+(y+16)+"h32"
        : edge === "left" ? "M"+x+" "+y+"v16" : "M"+(x+32)+" "+y+"v16"];
    });
    return {...cell,x,y,edges};
  });
}
