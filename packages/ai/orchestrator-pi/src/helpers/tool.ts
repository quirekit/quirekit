import type { AgentHarnessTool } from "@earendil-works/pi-agent-core";
import type { PiHelperOutcome, PiHelperSpawner } from "./types";

/** Name of the tool that hands parts of the work to helpers. */
export const delegateToolName = "delegate";

/**
 * @param task - The part the main conversation hands out.
 * @param count - Helpers working at the same time.
 * @returns The prompt one helper starts from.
 */
export function helperPrompt(task: string, count: number): string {
  return [
    `You are one of ${count} helpers working on this document at the same time; each owns its own part. Your part:`,
    "<task>", task.trim(), "</task>",
    "Change only what your part names. Leave the rest to the others: do not change settings that apply to the whole document, such as its design language or storyline, the order of its parts, or anything another helper owns.",
    "The plan and the look are already settled: do not read skills or rethink the design; follow the document's recorded design and the parts already done, and start on your part at once.",
    "The document has changed since this conversation began, so read your part with the document tools before editing it.",
    "When your part is done, check it once and fix what you find, then reply with one short line saying what you did."
  ].join("\n");
}

/**
 * @param outcome - How one helper's work ended.
 * @param index - Position of its part, from 0.
 * @returns The line the main conversation reads about it.
 */
function reportLine(outcome: PiHelperOutcome, index: number): string {
  const said = outcome.text.trim().replace(/\s+/gu, " ").slice(0, 400);
  if (outcome.ok) return `Part ${index + 1}: done. ${said}`;
  return `Part ${index + 1}: stopped early (${outcome.reason ?? "unknown"}).${said ? ` Last word: ${said}` : ""} Check this part and finish it yourself.`;
}

/**
 * Creates `delegate`: the main conversation hands independent parts of a large job to helpers that work on the
 * document at the same time, and reads back one line from each.
 * @param spawner - Starts helpers and bounds how many one call may start.
 * @returns The Pi tool.
 */
export function createPiDelegateTool(spawner: PiHelperSpawner): AgentHarnessTool<undefined> {
  return {
    name: delegateToolName,
    label: "Helpers",
    description: `Hands independent parts of a large job to helpers that work on the document at the same time, then reports what each did. Use it when the parts do not depend on each other, such as drawing groups of slides once the storyline and design are settled. Make sure every part already exists, then give each task everything its helper needs: exactly which parts it owns (for example slides s5 to s8) and what to put in each. Helpers see the document and have the same document tools except this one, and change only their own parts. Hand out every part in this one call, from 2 to ${spawner.maxHelpers} tasks, and check the whole document after they finish.`,
    parameters: {
      type: "object",
      properties: {
        tasks: {
          type: "array", minItems: 2, maxItems: spawner.maxHelpers,
          items: { type: "string", description: "One helper's part: which parts of the document it owns and what to do in each." }
        }
      },
      required: ["tasks"],
      additionalProperties: false
    } as never,
    executionMode: "sequential",
    replay: "never",
    async execute(_toolCallId, input, onUpdate, _toolContext, _invocation, context) {
      const tasks = ((input as { tasks?: unknown }).tasks as unknown[] | undefined ?? []).filter((task): task is string => typeof task === "string" && task.trim() !== "");
      if (tasks.length < 2 || tasks.length > spawner.maxHelpers) throw new Error(`delegate takes from 2 to ${spawner.maxHelpers} non-empty tasks, all parts in one call.`);
      const signal = context.abortSignal ?? new AbortController().signal;
      let finished = 0;
      // Every helper starts at once; each reports when it ends, so the conversation sees progress before all are done.
      const outcomes = await Promise.all(tasks.map(async (task, index) => {
        const outcome = await spawner.spawn(helperPrompt(task, tasks.length), index, signal)
          .catch((error: unknown): PiHelperOutcome => ({ ok: false, text: "", reason: error instanceof Error ? error.message : String(error) }));
        finished += 1;
        onUpdate({ content: [{ type: "text", text: `${finished} of ${tasks.length} parts finished.` }], details: { finished, total: tasks.length } });
        return outcome;
      }));
      signal.throwIfAborted();
      const parts = outcomes.map(({ ok, turns, output, ms }) => ({ ok, turns, output, ms }));
      return { content: [{ type: "text", text: outcomes.map(reportLine).join("\n") }], details: { finished: outcomes.filter(outcome => outcome.ok).length, total: tasks.length, parts } };
    }
  };
}
