import { defineCommand, type AnyCommands } from "@quirekit/core";
import {
  createAdjustWordParagraphIndentationCommand,
  createSetWordParagraphIndentationCommand
} from "./indentation";
import {
  createSetWordParagraphContextualSpacingCommand,
  createSetWordParagraphLineSpacingCommand,
  createSetWordParagraphSpacingCommand
} from "./spacing";
import { createSetWordParagraphSpacingSideCommand } from "./spacing-side";
import { createSetWordParagraphPropertiesCommand } from "./properties";
import { createInsertWordColumnBreakCommand, createInsertWordPageBreakCommand, describeWordBreakCommand } from "./page-break";
import { createInsertWordBlankPageCommand } from "./blank-page";
import { createSetWordDefaultTabStopCommand, type SetWordDefaultTabStopOptions } from "./default-tab";
import { createSetWordCharacterSpacingControlCommand, type SetWordCharacterSpacingControlOptions } from "./character-spacing";
import { createSetWordParagraphDropCapCommand, type SetWordParagraphDropCapOptions } from "./drop-cap";
import { defaultWordParagraphDropCapSettings } from "../model/drop-cap";
import type { WordHeadingAttributes } from "../word-heading";
import type {
  SetWordParagraphContextualSpacingOptions,
  SetWordParagraphIndentationOptions,
  SetWordParagraphLineSpacingOptions,
  SetWordParagraphPropertiesOptions,
  SetWordParagraphSpacingOptions,
  SetWordParagraphSpacingSideOptions
} from "./types";

/** Public Word paragraph command methods. */
type WordParagraphCommandMethods<ReturnType> = {
  insertWordBlankPage: () => ReturnType;
  insertWordPageBreak: (options?: { readonly position?: number }) => ReturnType;
  insertWordColumnBreak: (options?: { readonly position?: number }) => ReturnType;
  setWordParagraphProperties: (options: SetWordParagraphPropertiesOptions) => ReturnType;
  setWordParagraphIndentation: (options: SetWordParagraphIndentationOptions) => ReturnType;
  setWordParagraphSpacingSide: (options: SetWordParagraphSpacingSideOptions) => ReturnType;
  setWordParagraphSpacing: (options: SetWordParagraphSpacingOptions) => ReturnType;
  setWordParagraphLineSpacing: (options: SetWordParagraphLineSpacingOptions) => ReturnType;
  setWordParagraphContextualSpacing: (options: SetWordParagraphContextualSpacingOptions) => ReturnType;
  setWordParagraphDropCap: (options: SetWordParagraphDropCapOptions) => ReturnType;
  setWordDefaultTabStop: (options: SetWordDefaultTabStopOptions) => ReturnType;
  setWordCharacterSpacingControl: (options: SetWordCharacterSpacingControlOptions) => ReturnType;
  increaseWordParagraphIndentation: () => ReturnType;
  decreaseWordParagraphIndentation: () => ReturnType;
  setWordHeading: (attributes: WordHeadingAttributes) => ReturnType;
  toggleWordHeading: (attributes: WordHeadingAttributes) => ReturnType;
  exitWordHeadingAtEnd: () => ReturnType;
};

declare module "@quirekit/core" {
  interface Commands<ReturnType> {
    /** Commands installed by the WordParagraph and WordHeading extensions. */
    readonly wordParagraph: WordParagraphCommandMethods<ReturnType>;
  }
}

/**
 * Creates editor-facing Word paragraph commands.
 *
 * @param paragraphNodeNames - Registered paragraph-like textblock node names.
 * @returns Commands contributed by the Word paragraph extension.
 */
export function createWordParagraphCommands(
  paragraphNodeNames: readonly string[]
): AnyCommands {
  return {
    insertWordBlankPage: defineCommand({
      description: "Inserts an empty page before the paragraph, as Word's Insert > Blank Page does with page breaks around an empty paragraph.",
      target: "block",
      run: createInsertWordBlankPageCommand(paragraphNodeNames)
    }),
    insertWordPageBreak:
      describeWordBreakCommand(createInsertWordPageBreakCommand(paragraphNodeNames), "page"),
    insertWordColumnBreak:
      describeWordBreakCommand(createInsertWordColumnBreakCommand(paragraphNodeNames), "column"),
    setWordParagraphProperties:
      createSetWordParagraphPropertiesCommand(paragraphNodeNames),
    setWordParagraphIndentation:
      createSetWordParagraphIndentationCommand(paragraphNodeNames),
    setWordParagraphSpacingSide: createSetWordParagraphSpacingSideCommand(paragraphNodeNames),
    setWordParagraphSpacing:
      createSetWordParagraphSpacingCommand(paragraphNodeNames),
    setWordParagraphLineSpacing:
      createSetWordParagraphLineSpacingCommand(paragraphNodeNames),
    setWordParagraphContextualSpacing:
      createSetWordParagraphContextualSpacingCommand(paragraphNodeNames),
    setWordParagraphDropCap: defineCommand({
      description: "Drops the first letter of the block into a frame spanning `lines` lines (default 3), or hangs it in the margin, as Word's Drop Cap does; "
        + "position \"none\" returns the letter to its paragraph. `font` sets the letter's font and `distance` its gap to the text in centimetres.",
      category: "段落",
      target: "block",
      params: {
        type: "object",
        required: ["position"],
        properties: {
          position: { enum: ["drop", "margin", "none"] },
          lines: { type: "integer", minimum: 1, maximum: 10 },
          font: { type: "string", minLength: 1, maxLength: 100 },
          distance: { type: "number", minimum: 0, maximum: 10 }
        },
        additionalProperties: false
      },
      adapt: (value) => {
        const params = value as { position: "drop" | "margin" | "none"; lines?: number; font?: string; distance?: number };
        return { position: params.position, lines: params.lines ?? defaultWordParagraphDropCapSettings.lines,
          fontFamily: params.font ?? null, distanceTwips: Math.round((params.distance ?? 0) * 1440 / 2.54) };
      },
      run: createSetWordParagraphDropCapCommand(paragraphNodeNames)
    }),
    setWordDefaultTabStop: createSetWordDefaultTabStopCommand(),
    setWordCharacterSpacingControl: createSetWordCharacterSpacingControlCommand(),
    increaseWordParagraphIndentation:
      createAdjustWordParagraphIndentationCommand(paragraphNodeNames, "increase"),
    decreaseWordParagraphIndentation:
      createAdjustWordParagraphIndentationCommand(paragraphNodeNames, "decrease")
  };
}
