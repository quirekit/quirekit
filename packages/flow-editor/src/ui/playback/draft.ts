import type { FlowchartPlaybackStep } from "@quirekit/flowchart";
import type { FlowchartEditor } from "@quirekit/flowchart-x6";
import { flowEditorText } from "../../locale/resolve";
import { appendStepChanges, appendStepEffects, groupStepEffects } from "./collection";
import { flowPlaybackEffects, flowStepId } from "./controls";
import { stepEffects } from "./effects";
import type { PlaybackStepDraft } from "./types";

/** @param existing - Optional authored step. @returns An independent, uncommitted capture. */
export function flowPlaybackDraft(existing?: FlowchartPlaybackStep): PlaybackStepDraft {
  return {
    existing, title: existing?.title ?? "", description: existing?.description ?? "",
    targets: [...new Set([...(existing?.changes.map(change => change.id) ?? []), ...(existing?.effects?.map(effect => effect.id) ?? [])])],
    edges: existing?.effects?.filter(effect => effect.kind === "travel" || effect.kind === "flow").map(effect => effect.id) ?? [],
    state: existing?.changes[0]?.state ?? "running", stateEdited: false, duration: String(existing?.duration ?? 1200),
    effect: existing ? existing.effects?.length ? "existing" : "none" : "pulse",
    direction: "forward", speed: "48", delay: "0", queued: undefined, queuedChanges: []
  };
}

/**
 * @param draft - Current detached intent.
 * @param editor - Live graph, read only on explicit capture.
 * @param locale - Language used to suggest the initial title.
 * @param initial - Capture automatically when opening a new step.
 * @returns Draft with stable target identities, unaffected by subsequent selection changes.
 */
export function captureFlowTargets(draft: PlaybackStepDraft, editor: FlowchartEditor, locale: string, initial = false): PlaybackStepDraft {
  const targets = [...editor.getState().selectedIds];
  if (targets.length > 1000) throw new Error("每步最多选择 1000 个目标");
  const selected = editor.getSelection(), ids = new Set(targets);
  const edges = selected.edges.filter(edge => ids.has(edge.id)).map(edge => edge.id);
  const first = selected.nodes.find(node => ids.has(node.id))?.text ?? selected.edges.find(edge => ids.has(edge.id))?.label;
  const reset = initial || (draft.queued !== undefined && !draft.targets.length) || draft.effect === "existing";
  const effect = reset ? edges.length && edges.length === targets.length ? "flow-dash" : "pulse" : draft.effect;
  const title = !draft.title.trim() && targets.length
    ? effect.startsWith("flow-") ? flowEditorText(locale, "连线流动") : first || flowEditorText(locale, "处理选中对象")
    : draft.title;
  return { ...draft, targets, edges, effect, title, stateEdited: true, duration: initial && effect === "flow-dash" ? "5000" : draft.duration };
}

/** @param preset - Chosen preset. @returns Whether only connector targets can receive it. */
export function flowConnectorEffect(preset: string): boolean {
  return preset.startsWith("flow-") || ["dot", "beam", "token", "vector"].includes(preset);
}

/** @param draft - Existing plan, current capture and append queue. @param locale - View language. @returns Choices and availability for either form. */
export function flowPlaybackDraftControls(draft: PlaybackStepDraft, locale: string) {
  const t = flowEditorText.bind(null, locale);
  const effects = flowPlaybackEffects(locale, !!draft.existing?.effects?.length, !!draft.edges.length);
  /** @param ms - Milliseconds stored in the trace. @returns Localized option in seconds. */
  const time = (ms: number) => ({ value: String(ms), label: t("{seconds} 秒", { seconds: ms / 1000 }) });
  return {
    effects, along: flowConnectorEffect(draft.effect), continuous: draft.effect.startsWith("flow-"),
    canSubmit: !!draft.title.trim() && !!(draft.targets.length || draft.queuedChanges.length || draft.queued?.length),
    groups: groupStepEffects(draft.queued ?? []).map(group => ({
      ...group, label: effects.find(item => item.value === group.preset)?.label ?? group.preset,
      summary: t("{count} 个目标 · {seconds} 秒开始", { count: group.effects.length, seconds: (group.effects[0]?.delay ?? 0) / 1000 })
    })),
    choices: (["pending", "running", "completed", "reused", "invalid"] as const).map((value, i) =>
      ({ value, label: t(["待处理", "处理中", "完成", "复用", "失效"][i]!) })),
    durations: [...new Set([500, 1000, 1200, 2000, 3000, 5000, 10000, draft.existing?.duration ?? 1200])].sort((a, b) => a - b).map(time),
    delays: [0, 200, 500, 1000, 1500, 2000].filter(ms => ms <= Number(draft.duration) - 100).map(time),
    directions: [{ value: "forward", label: t("沿连线方向") }, { value: "reverse", label: t("反向") }],
    speeds: [{ value: "24", label: t("慢速") }, { value: "48", label: t("标准") }, { value: "96", label: t("快速") }]
  };
}

/** @param draft - Detached authoring state. @returns The settings and effects for the current capture only. */
function currentCapture(draft: PlaybackStepDraft) {
  const { targets, edges, title, existing, state, effect } = draft;
  const changes = existing && !draft.stateEdited ? existing.changes
    : (flowConnectorEffect(effect) ? edges : targets).map(id => ({ id, state }));
  const effects = stepEffects({ animation: effect, targets, edges, title, existing: existing?.effects,
    direction: draft.direction === "reverse" ? "reverse" : "forward", speed: Number(draft.speed), delay: Number(draft.delay) });
  return { changes, effects };
}

/** @param draft - Active authoring state. @returns Capture queue after adding this group and releasing captured targets. */
export function appendFlowCapture(draft: PlaybackStepDraft): PlaybackStepDraft {
  if (!draft.targets.length) return draft;
  const current = currentCapture(draft);
  const queued = appendStepEffects(draft.queued ?? draft.existing?.effects ?? [], current.effects ?? []);
  const queuedChanges = appendStepChanges(draft.queued === undefined ? draft.existing?.changes ?? [] : draft.queuedChanges, current.changes);
  return { ...draft, queued, queuedChanges, targets: [], edges: [], effect: "pulse", delay: "0" };
}

/** @param draft - Validated authoring fields. @returns One explicit event retaining the host's untouched states and queued actions. */
export function applyFlowCapture(draft: PlaybackStepDraft): FlowchartPlaybackStep {
  const { existing, title, description, duration, queued } = draft;
  const current = draft.targets.length ? currentCapture(draft) : undefined;
  const effects = queued === undefined ? current?.effects : appendStepEffects(queued, current?.effects ?? []);
  const changes = queued === undefined ? current?.changes ?? [] : appendStepChanges(draft.queuedChanges, current?.changes ?? []);
  return { id: existing?.id ?? `step-${flowStepId()}`, title, ...(description ? { description } : {}),
    duration: Number(duration), changes, ...(effects ? { effects } : {}) };
}
