import { elapsedTime } from "../../session/usage/amounts";
import type { AiChatLocale } from "../../types";
import type { ProcessActivity, ProcessSequence, ProcessStep, TimedWork } from "./types";

/** Summary phrases by activity, in the order they are written. Counts are operations, not places in the document. */
const phrases: readonly (readonly [activity: ProcessActivity, chinese: (count: number) => string, english: (count: number) => string])[] = [
  ["read", count => `读取 ${count} 次`, count => `${count} ${count === 1 ? "read" : "reads"}`],
  ["attachment", count => `查看附件 ${count} 次`, count => `${count} attachment ${count === 1 ? "lookup" : "lookups"}`],
  ["guide", count => `查阅说明 ${count} 次`, count => `${count} guide ${count === 1 ? "lookup" : "lookups"}`],
  ["page", count => `查看页面 ${count} 次`, count => `${count} page ${count === 1 ? "check" : "checks"}`],
  ["draft", count => `起草修改 ${count} 次`, count => `${count} drafted ${count === 1 ? "edit" : "edits"}`],
  ["edit", count => `修改 ${count} 次`, count => `${count} ${count === 1 ? "edit" : "edits"}`],
  ["unchanged", count => `无改动 ${count} 次`, count => `${count} without changes`],
  ["other", count => `其他操作 ${count} 次`, count => `${count} other ${count === 1 ? "step" : "steps"}`]
];

/** @param step - One step. @returns Whether it is still in flight. */
export function processStepActive(step: ProcessStep): boolean {
  return step.part.state === "running" || step.part.state === "queued" || step.part.state === "streaming";
}

/**
 * Sums up finished work in one line. Thinking is named only when nothing else happened.
 * @param steps - Steps of one sequence without failures.
 * @param locale - Product language.
 * @returns Line such as "读取 3 次，修改 2 次".
 */
export function processSummary(steps: readonly ProcessStep[], locale: "zh-CN" | "en"): string {
  const zh = locale === "zh-CN";
  const own = new Map<string, number>();
  for (const step of steps) if (step.name) own.set(step.name, (own.get(step.name) ?? 0) + 1);
  const named = Array.from(own, ([name, count]) => zh ? `${name} ${count} 次` : count === 1 ? name : `${name} ×${count}`);
  named.push(...phrases.flatMap(([activity, chinese, english]) => {
    const count = steps.filter(step => step.name === undefined && step.activity === activity).length;
    return count ? [(zh ? chinese : english)(count)] : [];
  }));
  if (!named.length) return zh ? "思考" : "Thought";
  return named.join(zh ? "，" : ", ");
}

/**
 * @param work - Boundaries of one activity.
 * @param locale - Workspace language.
 * @param now - The host's current tick in epoch milliseconds.
 * @returns Elapsed time, suppressing incomplete timing data.
 */
export function chatWorkTime(work: TimedWork, locale: AiChatLocale, now: number): string {
  const end = work.running ? now : work.endedAt;
  return work.startedAt === undefined || end === undefined ? "" : elapsedTime(Math.max(0, end - work.startedAt), locale);
}

/**
 * @param sequence - Consecutive process entries from one answer.
 * @param locale - Workspace language.
 * @returns Summary and time span, with failed entries kept visible independently.
 */
export function chatProcessView(sequence: ProcessSequence, locale: AiChatLocale) {
  const routine = sequence.steps.filter(step => !step.attention);
  const attention = sequence.steps.filter(step => step.attention);
  // Concurrent reads may finish out of order. Use the latest active step and wall-clock span.
  const active = [...routine].reverse().find(processStepActive);
  const waiting = routine.some(step => step.part.state === "waiting");
  const title = active?.current ?? (waiting ? locale === "zh-CN" ? "等待批准" : "Awaiting approval" : processSummary(routine, locale));
  const starts = sequence.steps.flatMap(step => step.startedAt ?? []);
  const ends = sequence.steps.flatMap(step => step.endedAt ?? []);
  const work = { running: active !== undefined, startedAt: starts.length ? Math.min(...starts) : undefined,
    endedAt: ends.length && !waiting ? Math.max(...ends) : undefined };
  const tail = sequence.steps.at(-1)?.part;
  const live = tail?.kind === "reasoning" && tail.state === "streaming" ? tail.id : undefined;
  return { routine, attention, active, title, work, live };
}
