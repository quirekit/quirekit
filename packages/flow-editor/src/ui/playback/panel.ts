import { readFlowchartPlaybackTrace, type FlowchartPlaybackState, type FlowchartPlaybackStep, type FlowchartPlaybackTrace } from "@quirekit/flowchart";
import type { FlowchartEditor } from "@quirekit/flowchart-x6";
import type { QuireKitMenuEntry } from "@quirekit/ui";
import { flowEditorText } from "../../locale/resolve";
import { planWithSteps } from "./plan";

export const flowPlaybackPageSize = 40;

/** @param trace - Current visible plan. @param requested - Zero-based page. @returns A bounded projection for large recorded traces. */
export function flowPlaybackPage(trace: FlowchartPlaybackTrace, requested: number) {
  const count = Math.max(1, Math.ceil(trace.steps.length / flowPlaybackPageSize));
  const page = Math.max(0, Math.min(requested, count - 1)), start = page * flowPlaybackPageSize;
  const rows = trace.steps.slice(start, start + flowPlaybackPageSize).map((step, offset) => ({ step, index: start + offset }));
  return { page, count, rows };
}

/** @param state - Semantic player status. @param locale - View language. @returns Localized plan choices and status meanings. */
export function flowPlaybackPanel(state: FlowchartPlaybackState | undefined, locale: string) {
  const t = flowEditorText.bind(null, locale);
  return {
    status: t(({ idle: "准备步骤", ready: "准备播放", playing: "正在播放", paused: "已暂停", waiting: "等待执行事件", completed: "演示完成" } as const)[state?.status ?? "idle"]),
    legend: [
      { state: "pending", label: t("待处理"), icon: "clock" }, { state: "running", label: t("处理中"), icon: "play" },
      { state: "completed", label: t("完成"), icon: "check" }, { state: "reused", label: t("复用"), icon: "refreshCw" },
      { state: "invalid", label: t("失效"), icon: "close" }
    ],
    presentations: [{ value: "motion", label: t("数据动效") }, { value: "status", label: t("状态高亮") }]
  };
}

/** @param trace - Visible plan. @param step - Current row. @param locale - View language. @returns Contextual actions at the current order boundary. */
export function flowPlaybackStepMenu(trace: FlowchartPlaybackTrace, step: FlowchartPlaybackStep, locale: string): readonly QuireKitMenuEntry[] {
  const t = flowEditorText.bind(null, locale);
  return [{ value: "edit", label: t("编辑步骤"), icon: "edit" }, { value: "up", label: t("步骤上移"), icon: "moveUp", disabled: step === trace.steps[0] },
    { value: "down", label: t("步骤下移"), icon: "moveDown", disabled: step === trace.steps.at(-1) }, { value: "remove", label: t("移除步骤"), icon: "trash" }];
}

/** @param trace - Current plan. @param step - Exact row that opened the menu. @param action - User command.
 * @returns Updated plan when the row still belongs to this plan and the operation is in bounds. */
export function moveFlowPlaybackStep(trace: FlowchartPlaybackTrace, step: FlowchartPlaybackStep, action: string) {
  const index = trace.steps.indexOf(step);
  if (index < 0) return;
  const steps = [...trace.steps];
  if (action === "remove") steps.splice(index, 1);
  else {
    const target = index + (action === "up" ? -1 : action === "down" ? 1 : 0);
    if (target === index || target < 0 || target >= steps.length) return;
    [steps[index], steps[target]] = [steps[target]!, step];
  }
  return planWithSteps(trace, steps);
}

/**
 * @param editor - Graph owning the active session.
 * @param initial - Exact detached plan at the start of editing.
 * @param run - Run id captured when composition started.
 * @param current - Returns the latest visible plan, including host changes.
 * @param step - Accepted event.
 * @param editing - Whether the event replaces an existing one.
 * @returns An atomically validated plan, rejecting stale drafts and invalid connector targets.
 */
export async function acceptFlowPlaybackStep(editor: FlowchartEditor, initial: FlowchartPlaybackTrace, run: number,
  current: () => FlowchartPlaybackTrace, step: FlowchartPlaybackStep, editing: boolean) {
  /** Rejects host replacements before reading the source and after the asynchronous read. */
  function check(): void {
    if (editor.playback.getState().runId !== run || current() !== initial) throw new Error("演示已更换，请重新编排步骤");
  }
  check();
  const source = await editor.getDocument();
  check();
  const nodes = new Set(source.nodes.map(item => item.id)), edges = new Set(source.edges.map(item => item.id));
  const steps = editing ? initial.steps.map(item => item.id === step.id ? step : item) : [...initial.steps, step];
  return readFlowchartPlaybackTrace(planWithSteps(initial, steps), (id, kind) => edges.has(id) || (!kind && nodes.has(id)));
}

/**
 * @param trace - Previous UI plan.
 * @param run - Previous run id.
 * @param state - Lightweight player notification.
 * @param editor - Originating editor, queried for a preset only on run change.
 * @returns View data without copying incoming live events before a user requests their history.
 */
export function projectFlowPlaybackTrace(trace: FlowchartPlaybackTrace, run: number, state: FlowchartPlaybackState,
  editor: FlowchartEditor): FlowchartPlaybackTrace {
  if (!state.active) return trace;
  if (run !== state.runId) return state.mode === "preset" ? editor.playback.getTrace()
    : { title: state.title, presentation: state.presentation, steps: [] };
  return state.mode === "live" && trace.presentation !== state.presentation ? { ...trace, presentation: state.presentation } : trace;
}
