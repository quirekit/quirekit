import type { QuireKitChatInputToken } from "@quirekit/ui";
import type { AiChatReference } from "../document/types";
import { recoveredReferences } from "../composer/mentions";
import type { AiChatController } from "../types";
import type { AiChatStartTask } from "./types";

/**
 * @param current - Words the person has already entered.
 * @param text - Suggested prompt or text recovered from a message.
 * @returns The combined draft, ignoring repeated clicks on the same suggestion.
 */
export function appendChatDraft(current: string, text: string): string {
  if (!text || current === text || current.endsWith(`\n\n${text}`)) return current;
  return current ? `${current}\n\n${text}` : text;
}

/**
 * @param controller - Open conversation, including its registered skills.
 * @param task - A template or task from the introductory page.
 * @param tokens - Commands and explicit mentions already present in the draft.
 * @returns All selected targets, with the new command positioned at the start of its own paragraph.
 */
export function prepareChatTask(controller: AiChatController, task: Pick<AiChatStartTask, "prompt" | "skill">,
  tokens: readonly QuireKitChatInputToken[]): readonly QuireKitChatInputToken[] {
  const command = task.skill === undefined ? undefined : controller.options.slashCommands?.().find(item => item.id === task.skill);
  const { draft } = controller.getSnapshot();
  const text = command ? `/${command.label}` : "";
  const instruction = text ? `${text} ${task.prompt}` : task.prompt;
  const combined = appendChatDraft(draft, instruction);
  if (combined === draft) return tokens;
  controller.setDraft(combined);
  if (!command) return tokens;
  const from = combined.length - instruction.length;
  return [...tokens, {id:`start-${command.id}-${from}`, key:command.id, kind:"command", from, to:from + text.length, text}];
}

/**
 * @param controller - Owner of the current document draft.
 * @param text - Previously submitted text to restore after any unsent instructions.
 * @param tokens - Skills and mentions already present.
 * @param references - Original explicit document mentions, if any.
 * @returns Current tokens followed by the restored mentions at their new offsets.
 */
export function restoreChatDraft(controller: AiChatController, text: string, tokens: readonly QuireKitChatInputToken[],
  references?: readonly AiChatReference[]): readonly QuireKitChatInputToken[] {
  const { draft } = controller.getSnapshot();
  const combined = appendChatDraft(draft, text);
  if (draft === combined) return tokens;
  controller.setDraft(combined);
  return references?.length ? [...tokens, ...recoveredReferences(text, combined.length - text.length, references)] : tokens;
}
