import type { QuireKitChatInputToken } from "@quirekit/ui";
import type { AiChatSlashCommand } from "../../types";

/**
 * Builds what the model reads for a draft with picked slash commands: each `/name` token is replaced with the command's
 * prompt, the rest of the draft stays as typed.
 * @param draft - Draft text.
 * @param tokens - Tokens the composer keeps for picked commands.
 * @param commands - Commands offered now.
 * @returns The expanded text, or undefined when the draft has no picked command.
 */
export function expandSlashCommands(draft: string, tokens: readonly QuireKitChatInputToken[], commands: readonly AiChatSlashCommand[]): string | undefined {
  const picked = tokens.filter(token => token.kind === "command" && draft.slice(token.from, token.to) === token.text)
    .map(token => ({ token, command: commands.find(command => command.id === token.key) }))
    .filter((item): item is { token: QuireKitChatInputToken; command: AiChatSlashCommand } => item.command !== undefined)
    .sort((a, b) => b.token.from - a.token.from);
  if (picked.length === 0) return undefined;
  let text = draft;
  for (const { token, command } of picked) text = `${text.slice(0, token.from)}${command.prompt}${text.slice(token.to)}`;
  return text;
}
