import type { AiChatExecutionTraceEntry, AiChatMessagePart, AiChatSubmitInput, AiChatWorkspaceOptions } from "../types";
import type { AiChatReference, AiChatReferences } from "./types";

/** @param source - Current editor resolver. @param parts - Merged trace including the original tool arguments.
 * @param entry - New public fact. @param known - Links already seen in this answer.
 * @returns Deduplicated references for successful reads only.
 */
export function readReferences(source: AiChatReferences | undefined, parts: readonly AiChatMessagePart[], entry: AiChatExecutionTraceEntry,
  known: readonly AiChatReference[] = []): readonly AiChatReference[] | undefined {
  if (!source?.read || entry.status !== "succeeded" || entry.kind !== "tool-call" || known.length >= 12) return;
  const part = parts.find(item => item.kind === "trace" && item.entry.id === entry.id);
  if (part?.kind !== "trace") return;
  try {
    const links = new Map(known.map(link => [link.key, link]));
    for (const link of source.read(part.entry)) {
      links.set(link.key, link);
      if (links.size === 12) break;
    }
    if (links.size > known.length) return Array.from(links.values());
  } catch { /* A closed editor cannot navigate, but the successful read still counts. */ }
}

/** Resolve against the live SDK when a queued turn actually starts.
 * @param input - Accepted draft and targets. @param options - Bound editor.
 * @returns User text plus only the explicit native addresses needed to disambiguate it.
 */
export function addressedPrompt(input: AiChatSubmitInput & { readonly prompt: string }, options: AiChatWorkspaceOptions): string {
  const prompt = input.modelPrompt ?? input.prompt;
  if (!input.references?.length) return prompt;
  const addresses: string[] = [];
  for (const reference of input.references) {
    const current = options.references?.resolve(reference.key);
    if (!current) throw Object.assign(new Error("Reference expired"), { code: "stale-revision" });
    if (current.address) addresses.push(`@${reference.label} → ${current.address}`);
  }
  return addresses.length ? prompt + "\n" + addresses.join("\n") : prompt;
}
