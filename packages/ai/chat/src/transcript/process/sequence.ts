import type { QuireKitChatMessagePart } from "@quirekit/ui";
import type { ProcessSequence, ProcessStep } from "./types";

/** Give each uninterrupted sequence a stable presenter from the arrival of its first step.
 * @param parts - Ordered projected parts in a message.
 * @param steps - Steps among them, by part id.
 * @param messageId - Owning message.
 * @param locale - Product language for the fallback.
 * @returns Parts for the shared message list, preserving every timeline boundary.
 */
export function projectProcessSequences(parts: readonly QuireKitChatMessagePart[], steps: ReadonlyMap<string, ProcessStep>,
  messageId: string, locale: "zh-CN" | "en"): QuireKitChatMessagePart[] {
  const result: QuireKitChatMessagePart[] = [];
  let sequence: ProcessStep[] = [];
  for (const part of parts) {
    const step = steps.get(part.id);
    if (step === undefined) {
      result.push(part);
      sequence = [];
      continue;
    }
    if (!sequence.length) result.push({
      kind: "custom", id: `process:${part.id}`, name: "process-steps",
      fallback: locale === "zh-CN" ? "执行步骤" : "Work steps", data: { messageId, steps: sequence } satisfies ProcessSequence
    });
    sequence.push(step);
  }
  return result;
}
