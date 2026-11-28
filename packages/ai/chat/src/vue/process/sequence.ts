import type { QuireKitChatMessagePart } from "@quirekit/ui";
import type { ProcessRow, ProcessSequence, ProcessStep } from "./types";

/** Give each uninterrupted sequence a stable presenter from the arrival of its first step.
 * @param parts - Ordered projected parts in a message. @param readIds - Tools the document host identifies as reads.
 * @param messageId - Owning message. @param locale - Product language for the fallback.
 * @returns Parts for the shared message list, preserving every timeline boundary.
 */
export function projectProcessSequences(parts: readonly QuireKitChatMessagePart[], readIds: ReadonlySet<string>,
  messageId: string, locale: "zh-CN" | "en"): QuireKitChatMessagePart[] {
  const result: QuireKitChatMessagePart[] = [];
  let steps: ProcessStep[] = [];
  for (const part of parts) {
    if (!part.actions?.length && (part.kind === "reasoning" || (part.kind === "tool" && readIds.has(part.id)))) {
      if (!steps.length) result.push({
        kind: "custom", id: `process:${part.id}`, name: "process-steps",
        fallback: locale === "zh-CN" ? "执行步骤" : "Work steps", data: { messageId, steps } satisfies ProcessSequence
      });
      steps.push(part);
    } else {
      result.push(part);
      steps = [];
    }
  }
  return result;
}

/** @param steps - One uninterrupted sequence. @param inspected - Individually inspected steps that must stay in place.
 * @param anchors - Summaries that must retain their starting identity as earlier parallel reads settle.
 * @returns Consecutive finished steps organized into rows, with active or exceptional steps always individual.
 */
export function processRows(steps: readonly ProcessStep[], inspected: ReadonlySet<string>, anchors: ReadonlySet<string>): ProcessRow[] {
  const rows: ProcessRow[] = [];
  let consecutive: ProcessRow | undefined;
  for (const step of steps) {
    const routine = step.kind === "reasoning" ? step.state === "complete"
      : step.state === "succeeded" && !step.stateLabel && !step.error;
    if (!routine || inspected.has(step.id)) {
      rows.push([step]);
      consecutive = undefined;
    } else if (!consecutive || anchors.has(step.id)) {
      consecutive = [step];
      rows.push(consecutive);
    } else consecutive.push(step);
  }
  return rows;
}
