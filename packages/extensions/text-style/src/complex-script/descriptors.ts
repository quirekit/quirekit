import { defineCommand, type CommandSpec } from "@quirekit/core";

/**
 * Describes one complex-script value for Agents. Complex-script text (Arabic, Hebrew and other right-to-left scripts)
 * has its own font, size, bold and italic; Word documents set them on most runs, so they are commands, not view formats.
 * @param run - Setter command.
 * @param description - What the command sets.
 * @param value - Schema of the single value the setter takes.
 * @returns Described command.
 */
function describeComplexScriptValue(run: CommandSpec, description: string, value: Readonly<Record<string, unknown>>): CommandSpec {
  return defineCommand({
    description,
    category: "文字",
    target: "text",
    params: { type: "object", required: ["value"], properties: { value }, additionalProperties: false },
    // The setter takes the value as its argument.
    adapt: (input, { range }) => range === null ? null : (input as { value: unknown }).value,
    run
  });
}

/** @param run - Font setter. @returns Described command. */
export function describeComplexScriptFontFamilyCommand(run: CommandSpec): CommandSpec {
  return describeComplexScriptValue(run, "Sets the font of complex-script text such as Arabic or Hebrew in `text` (the whole block when left out), such as \"Arial\".",
    { type: "string", minLength: 1, examples: ["Arial", "Times New Roman"] });
}

/** @param run - Size setter. @returns Described command. */
export function describeComplexScriptFontSizeCommand(run: CommandSpec): CommandSpec {
  return describeComplexScriptValue(run, "Sets the font size of complex-script text in `text`, such as \"14pt\".",
    { type: "string", pattern: "^[0-9]+(\\.[0-9]+)?pt$" });
}

/** @param run - Bold setter. @returns Described command. */
export function describeComplexScriptBoldCommand(run: CommandSpec): CommandSpec {
  return describeComplexScriptValue(run, "Turns bold on (true) or off (false) for complex-script text in `text`.", { type: "boolean" });
}

/** @param run - Italic setter. @returns Described command. */
export function describeComplexScriptItalicCommand(run: CommandSpec): CommandSpec {
  return describeComplexScriptValue(run, "Turns italic on (true) or off (false) for complex-script text in `text`.", { type: "boolean" });
}

/**
 * Describes removing a complex-script value so the text falls back to its style.
 * @param run - Command removing the value.
 * @param what - The value it removes, as people name it.
 * @returns Described command.
 */
export function describeComplexScriptUnsetCommand(run: CommandSpec, what: string): CommandSpec {
  return defineCommand({
    description: `Removes the ${what} of complex-script text in \`text\` (the whole block when left out), so it follows the style again.`,
    category: "文字",
    target: "text",
    run
  });
}
