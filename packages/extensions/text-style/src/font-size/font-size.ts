import {
  createTextStyleAttributeExtension,
  type TextStyleAttributeExtensionOptions,
  unsetTextStyleAttributeCommand
} from "../attribute-extension";
import type { QuireAnyExtension } from "@quirekit/core";
import type { InheritedFontSizeResolver } from "./commands";
import {
  changeFontSizeCommand,
  setValidatedComplexScriptFontSizeCommand,
  setValidatedFontSizeCommand
} from "./commands";
import { describeComplexScriptFontSizeCommand, describeComplexScriptUnsetCommand } from "../complex-script/descriptors";

/** Options for the fontSize extension. */
export interface FontSizeOptions extends TextStyleAttributeExtensionOptions {
  /** The size text without a direct size is shown at; growing and shrinking such text start from 12 pt without it. */
  readonly resolveInheritedFontSize: InheritedFontSizeResolver | null;
}

const FontSizeAttribute = createTextStyleAttributeExtension({
  name: "fontSize",
  setCommandName: "setFontSize",
  unsetCommandName: "unsetFontSize",
  attributeName: "fontSize",
  styleName: "font-size",
  ai: { name: "fontSize", description: "Font size in points, such as \"18pt\".", schema: { type: "string", pattern: "^[0-9]+(\\.[0-9]+)?pt$" },
    present: { label: "字号", value: value => String(value).replace(/pt$/u, " 磅") } }
});

/** FontSize extension with validated set, unset, grow, and shrink commands. */
export const FontSize = FontSizeAttribute.extend<FontSizeOptions>({
  /** @returns Attribute options with no inherited-size resolver. */
  addOptions() {
    return { types: ["textStyle"], resolveInheritedFontSize: null };
  },

  /**
   * Creates all direct font-size commands.
   *
   * @returns Validated and Word-compatible command handlers.
   */
  addCommands() {
    return {
      setFontSize: setValidatedFontSizeCommand(),
      unsetFontSize: unsetTextStyleAttributeCommand("fontSize"),
      setComplexScriptFontSize: describeComplexScriptFontSizeCommand(setValidatedComplexScriptFontSizeCommand()),
      unsetComplexScriptFontSize: describeComplexScriptUnsetCommand(unsetTextStyleAttributeCommand(
        "fontSizeComplexScript"
      ), "font size"),
      increaseFontSize: changeFontSizeCommand(true, this.options.resolveInheritedFontSize),
      decreaseFontSize: changeFontSizeCommand(false, this.options.resolveInheritedFontSize)
    };
  }
});

/**
 * Creates the fontSize extension.
 *
 * @param options - Optional fontSize options.
 * @returns Extension that adds fontSize commands and attributes.
 */
export function fontSizeExtension(options: Partial<FontSizeOptions> = {}): QuireAnyExtension {
  return FontSize.configure(options);
}
