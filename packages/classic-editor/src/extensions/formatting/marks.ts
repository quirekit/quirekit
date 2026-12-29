import type { QuireAnyExtension } from "@quirekit/core";
import { Bold, Italic, Strike, Underline } from "@quirekit/starter-kit";
import {
  BackgroundColor, Color, DoubleStrike, FontFamily, Highlight, Language,
  LetterSpacing, Subscript, Superscript, TextStyle
} from "@quirekit/extension-text-style";
import type { ClassicEditorFormattingOptions } from "../types";
import { ClassicFontSize } from "../typography/sized";

// Declaration order determines mark rank. Product adapters may supply ribbon
// contributors but must not reorder the marks relative to file conversion.
const marks = {
  bold: Bold, doubleStrike: DoubleStrike, italic: Italic, highlight: Highlight,
  underline: Underline, strike: Strike, superscript: Superscript, subscript: Subscript
};
const styles = {
  textStyle: TextStyle, fontFamily: FontFamily, fontSize: ClassicFontSize,
  letterSpacing: LetterSpacing, language: Language, color: Color, backgroundColor: BackgroundColor
};
const owners = { ...marks, ...styles } satisfies Record<keyof ClassicEditorFormattingOptions, QuireAnyExtension>;

/**
 * @param options - Per-mark configuration or false to omit a capability.
 * @param adapters - Product-specific variants of the same semantic extensions.
 * @returns Enabled marks followed by TextStyle and its dependent commands.
 */
export function classicFormattingMarks(
  options: ClassicEditorFormattingOptions = {},
  adapters: Partial<Record<keyof ClassicEditorFormattingOptions, QuireAnyExtension>> = {}
): QuireAnyExtension[] {
  const keys = Object.keys(options.textStyle === false ? marks : owners) as (keyof ClassicEditorFormattingOptions)[];
  const enabled: QuireAnyExtension[] = [];
  for (const key of keys) {
    const config = options[key];
    if (config === false) continue;
    const owner: QuireAnyExtension = adapters[key] ?? owners[key];
    enabled.push(config ? owner.configure(config) : owner);
  }
  return enabled;
}

/** Formatting shared by hosts whose StarterKit already supplies the four basic marks. */
export const classicAdditionalTextStyles: readonly QuireAnyExtension[] = classicFormattingMarks({
  bold: false, italic: false, underline: false, strike: false
});
