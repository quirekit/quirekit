import type { AiChatMessage } from "../types";
import { decode } from "./interactions";

/** Build a new reviewable request. A plan is a progress report, never authority to repeat a write.
 * @param answer - Interrupted reply or parent of the selected helper.
 * @param goal - Original request.
 * @param zh - Workspace language.
 * @param only - Limit the restart to a selected step.
 * @returns Editable text with the person's decisions and a fresh document check.
 */
export function continuation(answer: AiChatMessage, goal: string, zh: boolean, only?: string): string {
  const details: string[] = [];
  for (const part of answer.parts ?? []) {
    if (part.kind === "steer") details.push(part.content);
    if (part.kind === "question") {
      const answers = part.state === "answered" ? decode(part.questions, part.answers) : undefined;
      part.questions.forEach((q, i) => details.push(q.title + " " + (answers?.[i]?.join(", ") ?? (zh ? "待确认" : "unanswered"))));
    }
    if (part.kind === "tasks") for (const step of part.steps) {
      if (step.state === "done") details.push((zh ? "已报告完成 " : "Reported done ") + step.label);
      else if (!only && !step.cancelled) details.push((zh ? "待核对 " : "Check ") + step.label);
    }
  }
  const coverage = new Map((answer.evidence ?? []).filter(row => row.total).map(row => [row.fileId, row]));
  for (const row of coverage.values()) if (row.missing?.length) {
    details.push(row.name + (zh ? " 尚未完整读取 " : " incomplete sections ") + row.missing.join(", "));
  }
  return [goal, ...details, zh ? "请先重新读取当前文档，核实进度，避免重复写入。未决审批需重新确认。" :
    "Read the current document first. Verify progress, avoid duplicate edits and seek fresh approval for pending changes.",
    only ? (zh ? "本次只续做 " : "Resume only ") + only : (zh ? "继续尚未完成的工作。" : "Continue the remaining work.")].join("\n");
}
