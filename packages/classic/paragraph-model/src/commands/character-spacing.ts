import type { CommandSpec } from "@quirekit/core";
import { normalizeWordParagraphCompatibility } from "../compatibility";
import type { WordParagraphCompatibility } from "../compatibility";

/** Word's document-wide character spacing control (`w:characterSpacingControl`). */
export type WordCharacterSpacingControl = NonNullable<WordParagraphCompatibility["characterSpacingControl"]>;

/** Options for the document-wide character spacing control. */
export interface SetWordCharacterSpacingControlOptions {
  /** Whether full-width punctuation, and Japanese kana, are compressed. */
  readonly mode: WordCharacterSpacingControl;
}

const modes: readonly WordCharacterSpacingControl[] = ["doNotCompress", "compressPunctuation", "compressPunctuationAndJapaneseKana"];

/**
 * Reads the effective mode; a document that does not name one is not compressed, as in Word.
 *
 * @param value - Root `wordParagraphCompatibility` attribute.
 * @returns Effective character spacing control.
 */
export function resolveWordCharacterSpacingControl(value: unknown): WordCharacterSpacingControl {
  return normalizeWordParagraphCompatibility(value).characterSpacingControl ?? "doNotCompress";
}

/**
 * Creates the command that changes how the whole document compresses punctuation.
 *
 * @returns Command refusing unknown and unchanged modes.
 */
export function createSetWordCharacterSpacingControlCommand(): CommandSpec {
  return (value) => (context) => {
    const mode = (value as Partial<SetWordCharacterSpacingControlOptions> | null)?.mode;
    if (mode === undefined || !modes.includes(mode)) return false;
    if (!Object.hasOwn(context.tr.doc.type.attrs, "wordParagraphCompatibility")) return false;
    const current = context.tr.doc.attrs.wordParagraphCompatibility;
    if (resolveWordCharacterSpacingControl(current) === mode) return false;
    const compatibility = current && typeof current === "object" ? current as Record<string, unknown> : {};
    context.tr.setDocAttribute("wordParagraphCompatibility", { ...compatibility, characterSpacingControl: mode });
    context.dispatch?.(context.tr);
    return true;
  };
}
