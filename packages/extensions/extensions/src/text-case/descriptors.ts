import { defineCommand, type CommandSpec } from "@quirekit/core";

/** Change-case modes offered to Agents, in the order Word's Change Case menu lists them. */
const modes = ["sentence", "lower", "upper", "capitalize", "toggle", "halfwidth", "fullwidth"] as const;

/**
 * Describes Word's Change Case for Agents: rewrites the characters of the selected text, keeping their formatting.
 * @param run - Change-case command taking one mode.
 * @returns Described command.
 */
export function describeChangeTextCaseCommand(run: CommandSpec): CommandSpec {
  return defineCommand({
    description: "Rewrites the characters of `text` in the block (the whole block when `text` is left out), keeping their formatting: "
      + "\"sentence\" capitalizes each sentence's first letter, \"lower\"/\"upper\" change every letter, \"capitalize\" capitalizes each word, "
      + "\"toggle\" swaps upper and lower case, \"halfwidth\"/\"fullwidth\" convert Latin letters, digits and punctuation between half and full width.",
    target: "text",
    params: {
      type: "object",
      required: ["mode"],
      properties: { mode: { enum: [...modes] } },
      additionalProperties: false
    },
    // The command takes the mode as its argument.
    adapt: (value, { range }) => range === null ? null : (value as { mode: (typeof modes)[number] }).mode,
    run
  });
}
