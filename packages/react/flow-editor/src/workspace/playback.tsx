import { useEffect, useRef, useState } from "react";
import { QuireButton, QuireIcon, QuireIconButton, QuireMenu, QuirePagination, QuireSelect, QuireSlider, QuireToolbar } from "@quirekit/ui-react";
import type { FlowchartPlaybackState, FlowchartPlaybackStep, FlowchartPlaybackTrace } from "@quirekit/flowchart";
import { runFlowPlayback, flowPlaybackAdvancing, flowPresentation, acceptFlowPlaybackStep, flowEditorText, flowPlaybackControls, flowPlaybackPage, flowPlaybackPageSize, flowPlaybackPanel,
  flowPlaybackRates, flowPlaybackStepMenu, moveFlowPlaybackStep, projectFlowPlaybackTrace } from "@quirekit/flow-editor/controls";
import { Compose } from "./compose";
import type { FlowScope } from "./types";

/** @param scope - Current graph and host callbacks. @returns A detached plan that survives closing and reopening the inspector. */
export function usePlayback(scope: FlowScope) {
  const { engine, options } = scope;
  const [state, publish] = useState<FlowchartPlaybackState>();
  const [open, show] = useState(false), [trace, setTrace] = useState<FlowchartPlaybackTrace>({ title: "", steps: [] });
  const current = useRef(trace), callback = useRef(options.onPlayback);
  callback.current = options.onPlayback;
  /** @param value - A new detached plan or explicit snapshot of a live run. */
  function update(value: FlowchartPlaybackTrace): void { current.current = value; setTrace(value); }
  useEffect(() => {
    publish(undefined); show(false);
    update({ title: flowEditorText(scope.locale, "流程演示"), presentation: "motion", steps: [] });
    if (!engine) return;
    let lastRun = -1;
    return engine.playback.subscribe(next => {
      publish(next);
      if (next.active) show(true);
      const projected = projectFlowPlaybackTrace(current.current, lastRun, next, engine);
      if (projected !== current.current) update(projected);
      lastRun = next.runId;
      callback.current?.(next);
    });
  }, [engine]);
  useEffect(() => {
    if (engine && options.playback) scope.run(owner => owner.playback.load(options.playback!));
  }, [engine, options.playback, options.mode]);
  return { state, trace, open, current, update, hide: () => show(false) };
}

/** @param props - A transient teaching plan independent of document history. @returns Playback inspector. */
export function Playback({ scope, session, close }: { scope: FlowScope; session: ReturnType<typeof usePlayback>; close: () => void }) {
  const { engine, options, run } = scope, t = flowEditorText.bind(null, scope.locale), player = engine!.playback;
  const { trace, update, current } = session;
  const state = session.state ?? player.getState(), live = state.mode === "live", restricted = options.mode === "presentation";
  const [draft, edit] = useState<{ run: number; trace: FlowchartPlaybackTrace; step?: FlowchartPlaybackStep }>();
  const [page, selectPage] = useState(0);
  const pagination = flowPlaybackPage(trace, page), panel = flowPlaybackPanel(state, scope.locale);
  const count = state.active ? state.count : trace.steps.length;
  const advancing = flowPlaybackAdvancing(state);
  useEffect(() => { selectPage(0); if (state.active) edit(undefined); }, [state.runId]);
  useEffect(() => { selectPage(pagination.page); }, [pagination.page]);
  /** @param command - Explicit playback operation. */
  function execute(command: string): void {
    run(() => runFlowPlayback({ editor:engine!, state, trace },command));
  }
  /** @param next - Detached user intent. */
  function change(next: FlowchartPlaybackTrace): void {
    player.close(); update(next); edit(undefined);
  }
  /** @param step - Exact captured row or a new step. */
  function compose(step?: FlowchartPlaybackStep): void {
    if (live || restricted) return;
    player.close();
    edit({ run: player.getState().runId, trace, ...(step ? { step } : {}) });
  }
  return <aside className="qk-flow-playback" aria-label={t("流程演示")}>
    <div className="qk-flow-playback__heading"><h2>{trace.title || t("流程演示")}</h2>
      {!restricted && <QuireIconButton inline className="qk-panel-close" label={t("退出演示")} onClick={() => { player.close(); session.hide(); close(); engine!.focus(); }}>
        <QuireIcon name="close" size={16} /></QuireIconButton>}</div>
    <div className="qk-flow-playback__controls">
      <QuireToolbar label={t("演示播放控制")} items={flowPlaybackControls(state, count, scope.locale)} preserveFocus onExecute={event => execute(event.value)} />
      <QuireSelect value={String(state.rate)} items={flowPlaybackRates} label={t("播放倍速")} width="76px" size="sm" placement="bottom-end"
        onValueChange={value => value && run(() => player.setRate(Number(value)))} />
    </div>
    {!!state.current?.effects?.length && !advancing && <div className="qk-flow-playback__seek"><QuireSlider label={t("步骤内预览")}
      value={[Math.round(player.getProgress() * 100)]} unit="%" onValueChange={values => run(() => player.seekProgress((values[0] ?? 0) / 100))} /></div>}
    <div className="qk-flow-playback__scroll">
      {!restricted && !live && <div className="qk-flow-playback__presentation"><span>{t("表现方式")}</span>
        <QuireSelect value={trace.presentation ?? "status"} label={t("表现方式")} width="128px" size="sm" items={panel.presentations}
          onValueChange={value => { const next = flowPresentation(trace,value); if (next) change(next); }} /></div>}
      <div className="qk-flow-playback__progress"><span>{panel.status}</span><span>{t("{index} / {count} 步", { index: state.index, count })}</span></div>
      <div className="qk-flow-playback__explanation" aria-live="polite" aria-atomic="true"><h3>{state.current?.title ?? t("选择步骤，开始演示")}</h3>
        {state.current?.description ? <p>{state.current.description}</p> : live && <p>{t("新的执行事件到达后，会依次显示节点与连线状态。")}</p>}</div>
      {trace.presentation !== "motion" && <ul className="qk-flow-playback__legend" aria-label={t("运行状态图例")}>
        {panel.legend.map(item => <li key={item.state} data-state={item.state}><QuireIcon name={item.icon} size={12} /><span>{item.label}</span></li>)}
      </ul>}
      {state.reducedMotion && <p className="qk-flow-playback__helper">{t("已按系统偏好减少动效，状态与步骤仍可查看。")}</p>}
      <div className="qk-flow-playback__list-heading"><h3>{t("演示步骤")}</h3>
        {live ? <QuireButton size="xs" variant="ghost" onClick={() => update(player.getTrace())}>{t("查看执行记录")}</QuireButton>
          : !restricted && !draft && <QuireButton size="xs" variant="outline" disabled={scope.state?.composing}
            onClick={() => compose()}>{t("新增步骤")}</QuireButton>}</div>
      {!draft && !trace.steps.length && <p className="qk-flow-playback__helper">{t(live ? "执行记录可按需打开；播放控制始终使用最新事件。" : "选择图形或连线，新增步骤并选择动效。多个目标可同时播放。")}</p>}
      {draft ? <Compose scope={scope} existing={draft.step} close={() => edit(undefined)}
        save={step => run(async owner => {
          const next = await acceptFlowPlaybackStep(owner, draft.trace, draft.run, () => current.current, step, !!draft.step);
          change(next);
        })} />
        : <ol className="qk-flow-playback__steps">{pagination.rows.map(({ step, index }) => <li key={step.id} data-current={state.current?.id === step.id ? "" : undefined}>
          <QuireButton className="qk-flow-playback__step" size="sm" variant="ghost" aria-label={index + 1 + " " + step.title}
            aria-current={state.current?.id === step.id ? "step" : undefined} onClick={() => run(() => { if (!state.active) player.load(trace); player.seek(index + 1); })}>
            <span className="qk-flow-playback__step-content"><span className="qk-flow-playback__step-number">{index + 1}</span><span className="qk-flow-playback__step-title">{step.title}</span></span>
          </QuireButton>
          {!restricted && !live && <div className="qk-flow-playback__step-actions"><QuireMenu ariaLabel={t("步骤操作")} placement="bottom-end"
            trigger={<QuireIconButton label={t("步骤操作：{title}", {title: step.title})} size="xs" variant="ghost"><QuireIcon name="moreHorizontal" size={16} /></QuireIconButton>}
            items={flowPlaybackStepMenu(trace, step, scope.locale)} onSelect={value => {
              if (!current.current.steps.includes(step)) return;
              if (value === "edit") { compose(step); return; }
              const next = moveFlowPlaybackStep(current.current, step, value);
              if (next) change(next);
            }} /></div>}
        </li>)}</ol>}
      {pagination.count > 1 && <div className="qk-flow-playback__pagination">
        <QuirePagination size="xs" count={trace.steps.length} pageSize={flowPlaybackPageSize} page={pagination.page + 1} onPageChange={value => selectPage(value - 1)}
          layout={["previous", "compact", "next"]} previousLabel={t("上一页步骤")} nextLabel={t("下一页步骤")} />
      </div>}
      {!restricted && !live && <p className="qk-flow-playback__helper">{t("演示步骤仅在当前会话保留，图形源文件不会自动保存编排。")}</p>}
    </div>
  </aside>;
}
