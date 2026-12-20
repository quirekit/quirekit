import type { AgentHarnessTool } from "@earendil-works/pi-agent-core";
import type { QuireAiSessionActions, QuireAiTaskStep } from "@quirekit/ai-runtime";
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
  if (outcome.reason === "user-cancelled") return `Part ${index + 1}: cancelled by the user. Do not resume it.`;
  if (outcome.ok) return `Part ${index + 1}: done. ${said}`;
  return `Part ${index + 1}: stopped early (${outcome.reason ?? "unknown"}).${said ? ` Last word: ${said}` : ""} Check this part and finish it yourself.`;
}

/** Reject duplicate work and explicit shared slide targets before any helper can write.
 * @param tasks - Proposed independent work.
 */
function rejectOverlappingParts(tasks: readonly string[]): void {
  const seen = new Set<string>();
  for (const task of tasks) {
    const targets = new Set([task.trim().toLowerCase()]);
    for (const match of task.matchAll(/\bs(\d+)\b(?:\s*(?:to|[-–~至])\s*s?(\d+)\b)?/giu)) {
      const from = Number(match[1]);
      const to = Number(match[2] ?? from);
      if (!Number.isSafeInteger(to) || !Number.isSafeInteger(from) || Math.abs(to - from) > 1000) throw new Error("Use a smaller slide range.");
      for (let i = Math.min(from, to); i <= Math.max(from, to); i++) targets.add("s" + i);
    }
    for (const key of targets) {
      if (seen.has(key)) throw new Error("Overlapping tasks. Use disjoint slide targets or finish sequentially.");
      seen.add(key);
    }
  }
}

/**
 * Creates `delegate`: the main conversation hands independent parts of a large job to helpers that work on the
 * document at the same time, and reads back one line from each.
 * @param actions - Optional presentation of actual helper results in the parent run.
 * @param spawner - Starts helpers and bounds how many one call may start.
 * @returns The Pi tool.
 */
export function createPiDelegateTool(spawner: PiHelperSpawner, actions?: QuireAiSessionActions): AgentHarnessTool<undefined> {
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
    async execute(toolCallId, input, onUpdate, _toolContext, _invocation, context) {
      const tasks = ((input as { tasks?: unknown }).tasks as unknown[] | undefined ?? []).filter((task): task is string => typeof task === "string" && task.trim() !== "");
      if (tasks.length < 2 || tasks.length > spawner.maxHelpers) throw new Error(`delegate takes from 2 to ${spawner.maxHelpers} non-empty tasks, all parts in one call.`);
      rejectOverlappingParts(tasks);
      const signal = context.abortSignal ?? new AbortController().signal;
      let finished = 0;
      const steps: QuireAiTaskStep[] = tasks.map(task => ({ label: task.trim().slice(0, 160), state: "running" }));
      actions?.progress("helpers:" + toolCallId, [...steps]);
      // Every helper starts at once; each reports when it ends, so the conversation sees progress before all are done.
      const outcomes = await Promise.all(tasks.map(async (task, index) => {
        const stop = new AbortController();
        const release = actions?.bindHelper?.("helpers:" + toolCallId, index, () => stop.abort());
        const start = Date.now();
        const response = await spawner.spawn(helperPrompt(task, tasks.length), index, AbortSignal.any([signal, stop.signal]))
          .catch((error: unknown): PiHelperOutcome => ({ ok: false, text: "", reason: error instanceof Error ? error.message : String(error) })).finally(release);
        const outcome: PiHelperOutcome = stop.signal.aborted ? { ...response, ok: false, reason: "user-cancelled", text: "" } : response;
        finished += 1;
        steps[index] = { label: steps[index]!.label, state: outcome.ok ? "done" : "failed",
          cancelled: stop.signal.aborted, ms: outcome.ms ?? Date.now() - start, output: outcome.output,
          detail: (outcome.text || outcome.reason || "").slice(0, 400) };
        if (!signal.aborted) actions?.progress("helpers:" + toolCallId, [...steps]);
        onUpdate({ content: [{ type: "text", text: `${finished} of ${tasks.length} parts finished.` }], details: { finished, total: tasks.length } });
        return outcome;
      }));
      signal.throwIfAborted();
      const parts = outcomes.map(({ ok, turns, output, ms }) => ({ ok, turns, output, ms }));
      return { content: [{ type: "text", text: outcomes.map(reportLine).join("\n") }], details: { finished: outcomes.filter(outcome => outcome.ok).length, total: tasks.length, parts } };
    }
  };
}
