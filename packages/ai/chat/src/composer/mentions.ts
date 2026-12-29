import type { QuireKitChatInputQuery, QuireKitChatInputCandidate, QuireKitChatInputToken } from "@quirekit/ui";
import type { AiChatReference } from "../document/types";
import type { AiChatAttachment } from "../attachments/types";
import type { AiChatController, AiChatSnapshot } from "../types";
import type { createChatDraftFiles } from "../attachments/draft";

/** @param snapshot - Current conversation only. @returns Recent file references, newest first. */
function recentFiles(snapshot: AiChatSnapshot): Map<string, AiChatAttachment> {
  const recent = new Map<string, AiChatAttachment>();
  for (const message of snapshot.messages.slice(-40).reverse()) {
    if (message.role !== "user") continue;
    for (const file of message.attachments ?? []) {
      if (!recent.has(file.id)) recent.set(file.id, file);
      if (recent.size === 24) return recent;
    }
  }
  return recent;
}

/**
 * @param snapshot - Current conversation, including the unsent draft.
 * @param needle - Case-folded text following the at sign.
 * @param zh - Use Chinese labels.
 * @returns A bounded menu of already attached and explicitly reusable files.
 */
export function fileCandidates(snapshot: AiChatSnapshot, needle: string, zh: boolean): QuireKitChatInputCandidate[] {
  const current = snapshot.draftAttachments ?? [];
  const history = recentFiles(snapshot);
  for (const file of current) history.delete(file.id);
  return [...current, ...history.values()].flatMap((file, index) => {
    if (!file.name.toLocaleLowerCase().includes(needle)) return [];
    const description = index < current.length ? (zh ? "附件 " : "File ") + (index + 1)
      : zh ? "从本次对话重新添加" : "Attach again from this conversation";
    return [{ key: file.id, label: file.name, description }];
  });
}

/**
 * Only an explicit new mention can reattach a previous file. Editing a nearby word or
 * deleting a file card must never silently send the file again.
 * @param snapshot - Source conversation.
 * @param files - Current composer.
 * @param before - Tokens before this edit.
 * @param after - Tokens after this edit.
 */
export function attachMentions(snapshot: AiChatSnapshot, files: Pick<ReturnType<typeof createChatDraftFiles>, "restore">,
  before: readonly QuireKitChatInputToken[], after: readonly QuireKitChatInputToken[]): void {
  const added = after.filter(token => token.kind === "mention" && !before.some(old => old.id === token.id));
  if (!added.length) return;
  const recent = recentFiles(snapshot);
  const matches = added.flatMap(token => recent.get(token.key) ?? []);
  if (matches.length) files.restore(matches);
}

/** @param draft - Literal draft. @param tokens - Exact occurrences chosen from the picker.
 * @returns Native locations only, excluding manual text, commands and file mentions.
 */
export function chosenReferences(draft: string, tokens: readonly QuireKitChatInputToken[]): AiChatReference[] {
  const picked = new Map<string, AiChatReference>();
  for (const token of tokens) {
    if (token.kind !== "mention" || !token.key.startsWith("doc:") || token.text !== draft.slice(token.from, token.to)) continue;
    const key = token.key.slice(4);
    picked.set(key, { key, label: token.text.slice(1), offset: token.from });
  }
  return [...picked.values()];
}

/** @param text - Original prompt. @param offset - Start in the combined draft.
 * @param references - Saved structured mentions. @returns Restored input tokens.
 */
export function recoveredReferences(text: string, offset: number, references: readonly AiChatReference[]): QuireKitChatInputToken[] {
  return references.flatMap(item => {
    const value = "@" + item.label;
    const index = item.offset ?? text.indexOf(value);
    if (index < 0 || !text.startsWith(value, index)) return [];
    const from = index + offset;
    return [{ id: "restored-" + from, key: "doc:" + item.key, kind: "mention" as const, from, to: from + value.length, text: value }];
  });
}

/**
 * @param controller - Conversation supplying reachable files, targets and commands.
 * @param query - Search text after a trigger.
 * @param signal - Cancellation of a superseded query.
 * @param zh - Use Chinese file labels.
 * @returns Bounded suggestions for the rich composer.
 */
export function chatInputCandidates(controller: AiChatController, query: QuireKitChatInputQuery, signal: AbortSignal, zh: boolean): readonly QuireKitChatInputCandidate[] {
  if (signal.aborted) return [];
  const needle = query.search.toLocaleLowerCase();
  if (query.kind === "mention") {
    const files = controller.options.attachments !== false ? fileCandidates(controller.getSnapshot(), needle, zh) : [];
    const targets = controller.options.references?.find(needle, zh) ?? [];
    return [...files.slice(0, 4), ...targets.map(({ key, label, description }) => ({
      key: "doc:" + key, label, ...(description ? { description } : {})
    })), ...files.slice(4)];
  }
  return (controller.options.slashCommands?.() ?? [])
    .filter(command => !needle || command.label.toLocaleLowerCase().includes(needle) || command.description?.toLocaleLowerCase().includes(needle))
    .slice(0, 30).map(command => ({ key: command.id, label: command.label, ...(command.description ? { description: command.description } : {}) }));
}
