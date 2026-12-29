import { withSourceOperation, type SourceBlockControls } from "@quirekit/msfe-core";
import { highlightColors, readHighlightHeader } from "../../highlight/attributes";
import { updateMdHighlight } from "../../highlight/commands";
import type { MdHighlightAttributes, MdHighlightColor } from "../../highlight/types";
import type { MdEditorLocale } from "../../types";
import { blockLabels } from "../../vue/blocks/labels";

/** @param controls - Exact captured block. @returns Validated highlight colors if the block supports them. */
export function mdBlockHighlight(controls: SourceBlockControls) {
  const { editor, block } = controls;
  return block.name === "CustomContainer" ? readHighlightHeader(editor.state.sliceDoc(block.from, editor.state.doc.lineAt(block.from).to)) : null;
}

/** @param locale - Palette language. @returns The same six surface and seven text choices in both menus. */
export function mdBlockPalette(locale: MdEditorLocale) {
  const text = blockLabels(locale);
  return {
    surfaces: highlightColors.map(color => ({ value: color, label: text.surfaces[color] })),
    inks: [{ value: "default", label: text.defaultInk }, ...highlightColors.map(color => ({ value: color, label: text.inks[color] }))],
  };
}

/** @param controls - Captured block. @param property - Palette field. @param value - Chosen color. @returns Whether the source header changed. */
export function applyMdBlockColor(controls: SourceBlockControls, property: "color" | "text", value: string): boolean {
  if (!(property === "text" && value === "default") && !highlightColors.includes(value as MdHighlightColor)) return false;
  const change: Partial<MdHighlightAttributes> = { [property]: value === "default" ? undefined : value };
  return controls.run(withSourceOperation(updateMdHighlight(controls.block.from, change, true), { kind: "md.highlight.color", facts: { ...change } }));
}
