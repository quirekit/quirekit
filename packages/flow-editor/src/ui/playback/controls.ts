import { flowEditorText } from "../../locale/resolve";
import type { PlaybackControlsProps } from "./types";
import type { FlowchartPlaybackState } from "@quirekit/flowchart";
import type { QuireKitToolbarEntry } from "@quirekit/ui";
import { v4 as uuidv4 } from "uuid";
import { localizeFlowEntries } from "../../locale/projection";

/** @returns Stable step identity for a user-authored transient plan. */
export function flowStepId(): string { return uuidv4(); }

export const flowPlaybackRates = [0.25, 0.5, 1, 1.5, 2, 4].map(rate => ({ value: String(rate), label: String(rate) + "×" }));

/** @param state - Semantic player snapshot. @param count - Visible preset or live length.
 * @param locale - Current locale. @returns Available timeline actions. */
export function flowPlaybackControls(state: FlowchartPlaybackState | undefined, count: number, locale: string) {
  const advancing = flowPlaybackAdvancing(state);
  return localizeFlowEntries<QuireKitToolbarEntry>([
    { value: "play", label: advancing ? "暂停演示" : "播放演示", icon: advancing ? "pause" : "play", disabled: !count && state?.mode !== "live", tooltip: "空格：播放 / 暂停" },
    { value: "previous", label: "上一步", icon: "skipBack", disabled: !state?.index },
    { value: "next", label: "下一步", icon: "skipForward", disabled: !count || (!!state?.active && state.index >= count) },
    { value: "replay", label: "重播演示", icon: "rotateCcw", disabled: !count },
  ], locale);
}

/** @param locale - Interface language. @param existing - Preserve heterogeneous cues on edited events.
 * @param hasEdges - Whether the frozen selection includes any connectors.
 * @returns Applicable animation presets. */
export function flowPlaybackEffects(locale: string, existing: boolean, hasEdges: boolean) {
  const t = flowEditorText.bind(null, locale);
  return [ ...(existing ? [{ value: "existing", label: t("保留已有动效") }] : []),
  ...[{ value: "flow-dash", label: t("流动虚线") }, { value: "flow-beam", label: t("亮段流动") }, { value: "flow-dot", label: t("光点流动") }].map(item => ({ ...item, disabled: !hasEdges })),
  { value: "none", label: t("仅状态变化") }, { value: "pulse", label: t("柔和脉冲") }, { value: "appear", label: t("渐显") }, { value: "halo", label: t("扩散光环") },
  ...[{ value: "dot", label: t("单次粒子传递") }, { value: "beam", label: t("单次亮段传递") }, { value: "token", label: t("数据包传递") }, { value: "vector", label: t("向量传递") }].map(item => ({ ...item, disabled: !hasEdges })) ];
}

/** @param state - Current timeline. @returns Whether the timeline can be paused. */
export function flowPlaybackAdvancing(state: FlowchartPlaybackState | undefined) {
  return state?.status === "playing" || state?.status === "waiting";
}

/**
 * @param scope - Current player, captured plan and state.
 * @param command - Requested control.
 * @param start - Allow a host to prepare its editor before starting a preset.
 */
export function runFlowPlayback(scope: PlaybackControlsProps, command: string, start?: () => void): void {
  const { editor, state, trace } = scope;
  const player = editor.playback;
  if (command === "play" && flowPlaybackAdvancing(state)) { player.pause(); return; }
  if (command === "play" && start) return start();
  if (command === "previous") {
    if (state?.active && state.index > 0) player.seek(state.index - 1);
    return;
  }
  if (command !== "play" && command !== "next" && command !== "replay") return;
  if (!state?.active) player.load(trace);
  if (command === "play") player.play();
  else if (command === "next") player.step();
  else player.replay();
}

/** @param trace - Current user preset. @param value - Requested presentation.
 * @returns Updated presentation for a valid control only. */
export function flowPresentation(trace: PlaybackControlsProps["trace"], value: string | null | undefined) {
  if (value === "status" || value === "motion") return { ...trace, presentation: value } as const;
  return undefined;
}
