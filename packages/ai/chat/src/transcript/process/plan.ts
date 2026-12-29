import type { AiChatController, AiChatLocale } from "../../types";
import type { ChatPlan } from "./types";

/**
 * @param task - Latest state reported for this answer, including a stopped plan.
 * @param locale - Workspace language.
 * @returns Step labels, times and the user's existing plan controls.
 */
export function chatPlanView(task: ChatPlan, locale: AiChatLocale) {
  const zh = locale === "zh-CN";
  const labels = zh
    ? { pending:"待处理", running:"进行中", failed:"失败", done:"已完成", stopped:"未完成", cancelled:"已取消" }
    : { pending:"Pending", running:"Running", failed:"Failed", done:"Done", stopped:"Incomplete", cancelled:"Cancelled" };
  const rows = task.steps.map((step, index) => {
    const status = step.cancelled ? "cancelled" : task.settled && (step.state === "running" || step.state === "pending") ? "stopped" : step.state;
    const icon = status === "done" ? "check" : status === "running" ? "clock" : status === "failed" ? "alertTriangle" : "circle";
    const detail = task.parallel && (step.detail || step.ms != null)
      ? [step.detail, step.ms != null && (step.ms / 1000).toFixed(1) + "s", step.output != null && step.output + " tokens"].filter(Boolean).join(" ") : "";
    const skip = (zh ? "请跳过这一步并更新计划 " : "Skip this step and update the plan ") + step.label;
    const next = step.state === "pending" && index > 0 ? (zh ? "请将此步骤调整为下一步并更新计划 " : "Move this step to next and update the plan ") + step.label : "";
    const prefix = (zh ? "请更新计划 " : "Change plan step ") + step.label + " → ";
    return { label:step.label, state:step.state, status:labels[status], icon, detail, skip, next, prefix };
  });
  const done = task.steps.filter(step => step.state === "done").length;
  return {
    rows, open:!task.settled || done < rows.length, meta:done + " / " + rows.length,
    title:zh ? task.parallel ? "并行任务" : "任务计划" : task.parallel ? "Parallel tasks" : "Plan",
    resume:zh ? "只续做这一步" : "Resume this step", stop:zh ? "停止此任务" : "Stop this task", skip:zh ? "跳过" : "Skip",
    next:zh ? "优先处理" : "Move next", edit:zh ? "调整" : "Edit", field:zh ? "调整步骤" : "Change step", send:zh ? "发送调整" : "Send change"
  };
}

/**
 * @param controller - Active session owning this plan.
 * @param id - Task identity.
 * @param instruction - Request initiated by an explicit user action.
 * @param locale - Interface language.
 * @returns Acknowledgement only. A later progress event is required to change the step.
 */
export async function directChatPlan(controller: AiChatController, id: string, instruction: string, locale: AiChatLocale) {
  const zh = locale === "zh-CN";
  let sent = false;
  try { sent = !!await controller.directPlan?.(id, instruction); } catch { /* A closed run cannot accept changes. */ }
  return { sent, notice:sent ? zh ? "已发送调整请求" : "Change requested" : zh ? "未发送，请稍后再试" : "Not sent. Try again." };
}
