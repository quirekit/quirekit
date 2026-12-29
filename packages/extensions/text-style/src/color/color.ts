import {
  configureTextStyleAttributeExtension,
  createTextStyleAttributeExtension,
  unsetTextStyleAttributeCommand,
  type TextStyleAttributeExtensionOptions
} from "../attribute-extension";
import { getMarkAttributes, setMark, type CommandProps, type CommandSpec, type QuireAnyExtension } from "@quirekit/core";
import { readTextEffect } from "../text-effect/value";

/** Options for the color extension. */
export type ColorOptions = TextStyleAttributeExtensionOptions;

/** Attribute, HTML and AI declarations of the text color. */
const BaseColor = createTextStyleAttributeExtension({
  name: "color",
  setCommandName: "setColor",
  unsetCommandName: "unsetColor",
  attributeName: "color",
  styleName: "color",
  ai: { name: "color", description: "Text color as a CSS color, such as \"#FF0000\".", schema: { type: "string", minLength: 1, examples: ["#C00000"] }, present: { label: "文字颜色" } }
});

/** Color extension that stores `color` on the textStyle mark. */
export const Color = BaseColor.extend({
  addCommands() {
    return { setColor: setColorCommand(), unsetColor: unsetTextStyleAttributeCommand("color") };
  }
});

/**
 * Creates the command that sets the text color. A solid effect fill is drawn over the text color, so it is
 * removed from the recolored text; gradients, outlines and shadows stay.
 *
 * @returns Command that applies one color.
 */
function setColorCommand(): CommandSpec {
  return (value) => (context) => {
    const { state, tr } = context, markType = state.schema.marks.textStyle;
    if (markType === undefined) return false;
    if (tr.selection.empty) {
      return setMark("textStyle", { ...withoutSolidFill(getMarkAttributes(state, markType)), color: value })(context);
    }
    for (const { $from, $to } of tr.selection.ranges) retireSolidFills(tr, $from.pos, $to.pos);
    return setMark("textStyle", { color: value })(context);
  };
}

/**
 * Removes solid effect fills from the text of one range.
 *
 * @param tr - Transaction receiving the changes.
 * @param from - Range start.
 * @param to - Range end.
 */
function retireSolidFills(tr: CommandProps["tr"], from: number, to: number): void {
  tr.doc.nodesBetween(from, to, (node, position) => {
    const mark = node.isText ? node.marks.find(candidate => candidate.type.name === "textStyle") : undefined;
    const change = mark === undefined ? {} : withoutSolidFill(mark.attrs);
    if (mark === undefined || !("textEffect" in change)) return;
    tr.addMark(Math.max(position, from), Math.min(position + node.nodeSize, to), mark.type.create({ ...mark.attrs, ...change }));
  });
}

/**
 * Resolves the effect attribute without its solid fill.
 *
 * @param attributes - Current textStyle attributes.
 * @returns Replacement attribute, or nothing when no solid fill is present.
 */
function withoutSolidFill(attributes: Readonly<Record<string, unknown>>): { readonly textEffect?: unknown } {
  const effect = readTextEffect(attributes.textEffect);
  if (effect?.fill?.type !== "solid") return {};
  const { fill: _fill, ...rest } = effect;
  return { textEffect: Object.keys(rest).length === 0 ? null : rest };
}

/**
 * Creates the color extension.
 *
 * @param options - Optional color options.
 * @returns Extension that adds color commands and attributes.
 */
export function colorExtension(options: Partial<ColorOptions> = {}): QuireAnyExtension {
  return configureTextStyleAttributeExtension(Color, options);
}
