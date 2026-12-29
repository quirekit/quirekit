import { useLayoutEffect, useRef, useState } from "react";
import { QuireButton, QuireField, QuireIcon, QuireIconButton, QuireInput, QuireSelect, QuireTextarea } from "@quirekit/ui-react";
import type { FlowchartPlaybackStep } from "@quirekit/flowchart";
import { appendFlowCapture, applyFlowCapture, captureFlowTargets, flowEditorText, flowPlaybackDraft,
  flowPlaybackDraftControls, flowPlaybackPreview, type PlaybackAnimation } from "@quirekit/flow-editor/controls";
import type { FlowScope } from "./types";

/** @param props - Finite preset. @returns The same static preview as in the selection menu. */
function Preview({ value }: { value: string }) {
  return <svg className="qk-flow-playback__effect-preview" viewBox="0 0 64 28" aria-hidden="true" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
    {flowPlaybackPreview(value).map((part, index) => <path key={index} d={part.d} opacity={part.opacity}
      stroke={part.stroke} fill={part.fill} strokeWidth={part.width} strokeDasharray={part.dash} />)}
  </svg>;
}

/** @param props - One detached playback event. @returns A form that never retargets the user's captured selection implicitly. */
export function Compose({ scope, existing, close, save }: {
  scope: FlowScope; existing: FlowchartPlaybackStep | undefined; close: () => void; save: (step: FlowchartPlaybackStep) => void;
}) {
  const t = flowEditorText.bind(null, scope.locale);
  const [draft, change] = useState(() => flowPlaybackDraft(existing));
  const controls = flowPlaybackDraftControls(draft, scope.locale);
  const form = useRef<HTMLFormElement>(null), restore = useRef(false);
  /** @param initial - Whether to initialize default title, effect and duration. */
  function capture(initial = false): void {
    scope.run(owner => change(captureFlowTargets(draft, owner, scope.locale, initial)));
  }
  useLayoutEffect(() => {
    if (!existing) capture(true);
    form.current?.scrollIntoView({ block: "start", inline: "nearest" });
  }, [scope.engine, existing]);
  useLayoutEffect(() => {
    if (!restore.current) return;
    restore.current = false;
    (form.current?.querySelector<HTMLButtonElement>("[data-flow-cue-capture]:not(:disabled)") ?? form.current?.querySelector<HTMLInputElement>("input"))?.focus();
  }, [draft.queued]);

  /** @param caption - Localized field. @param value - Current selection. @param update - Explicit user action.
   * @param items - Available choices. @param preview - Include the shared preset thumbnail. @returns Labelled select. */
  function field(caption: string, value: string, update: (value: string) => void,
    items: readonly { value: string; label: string }[], preview = false) {
    return <QuireField label={t(caption)} width="100%">{({ controlProps }) => <QuireSelect {...controlProps} value={value}
      label={t(caption)} width="100%" items={items} onValueChange={v => v && update(v)}
      {...(preview ? { renderItem: item => <span className="qk-flow-playback__effect-option"><Preview value={item.value} /><span>{item.label}</span></span> } : {})} />}</QuireField>;
  }
  return <form ref={form} className="qk-flow-playback__compose" onSubmit={event => {
    event.preventDefault();
    if (controls.canSubmit) scope.run(() => save(applyFlowCapture(draft)));
  }}>
    <QuireField label={t("步骤标题")} width="100%">{({ controlProps }) => <QuireInput {...controlProps}
      value={draft.title} onValueChange={title => change({ ...draft, title })} width="100%" maxLength={10000} />}</QuireField>
    <QuireField label={t("步骤说明")} width="100%">{({ controlProps }) => <QuireTextarea {...controlProps}
      value={draft.description} onValueChange={description => change({ ...draft, description })} width="100%" rows={2} maxLength={10000} />}</QuireField>
    {!!controls.groups.length && <div className="qk-flow-playback__effect-groups">
      <strong>{t("已添加 {count} 个动效", { count: draft.queued?.length ?? 0 })}</strong><ul>
        {controls.groups.map(group => <li key={group.key}><Preview value={group.preset} />
          <span className="qk-flow-playback__effect-summary"><span>{group.label}</span><small>{group.summary}</small></span>
          <QuireIconButton label={t("移除动效：{name}", { name: group.label })} variant="ghost" size="xs" onClick={() => {
            restore.current = true;
            change({ ...draft, queued: draft.queued?.filter(effect => !group.effects.includes(effect)) });
          }}><QuireIcon name="close" size={12} /></QuireIconButton></li>)}
      </ul></div>}
    {field("动效", draft.effect, value => change({ ...draft, effect: value as PlaybackAnimation }), controls.effects, true)}
    {controls.along && <div className="qk-flow-playback__fields">
      {field("流动方向", draft.direction, direction => change({ ...draft, direction }), controls.directions)}
      {controls.continuous && field("流动速度", draft.speed, speed => change({ ...draft, speed }), controls.speeds)}</div>}
    {controls.along && <p className="qk-flow-playback__helper">{t("应用于已捕获的 {count} 条连线。", { count: draft.edges.length })}
      {controls.continuous && " " + t("循环流动，直到这一阶段结束。")}</p>}
    <div className="qk-flow-playback__fields">
      {field("目标状态", draft.state, value => {
        const item = controls.choices.find(choice => choice.value === value);
        if (item) change({ ...draft, state: item.value, stateEdited: true });
      }, controls.choices)}
      {field("步骤时长", draft.duration, duration => change({ ...draft, duration,
        delay: Number(draft.delay) > Number(duration) - 100 ? "0" : draft.delay }), controls.durations)}
    </div>
    {draft.effect !== "existing" && draft.effect !== "none" && field("开始时间", draft.delay, delay => change({ ...draft, delay }), controls.delays)}
    <div className="qk-flow-playback__capture"><QuireButton data-flow-cue-capture="" size="sm" variant="outline"
      disabled={!scope.state!.selectedIds.length} onClick={() => capture()}>{t("使用当前选择")}</QuireButton>
      <span>{t("已捕获 {count} 个目标", { count: draft.targets.length })}</span></div>
    <div className="qk-flow-playback__form-actions"><QuireButton size="sm" variant="ghost" onClick={close}>{t("取消")}</QuireButton>
      <QuireButton data-flow-cue-add="" size="sm" variant="outline" disabled={!draft.targets.length}
        onClick={() => scope.run(() => change(appendFlowCapture(draft)))}>{t("追加动效")}</QuireButton>
      <QuireButton type="submit" size="sm" disabled={!controls.canSubmit}>{t(existing ? "保存步骤" : "添加步骤")}</QuireButton></div>
  </form>;
}
