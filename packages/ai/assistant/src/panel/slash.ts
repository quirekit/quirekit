import type { AiChatSlashCommand } from "@quirekit/ai-chat/session";
import { formatQuireAiSkillRequest, type QuireAiSkillLibrary } from "@quirekit/ai-runtime";

/**
 * Offers the enabled skills after `/`; picking one asks the model to read and follow it, in the AI core's words.
 * @param skills - Skill library.
 * @returns Reader of the commands, called when the menu opens so newly enabled skills appear.
 */
export function quireAiSkillSlashCommands(skills: QuireAiSkillLibrary): () => readonly AiChatSlashCommand[] {
  return () => skills.enabledEntries().map(skill => ({ id: skill.id, label: skill.name, description: skill.description, prompt: formatQuireAiSkillRequest(skill) }));
}
