import { useCallback, useRef, useState } from "react";
import { QuireButton, QuireIcon, QuireMenu, QuireTaskPanel, QuireToolbar, useQuireNarrowLayout } from "@quirekit/ui-react";
import { flowContextItems, flowEditorFailure, flowEditorText, flowViewportToolbar, insertFlowShape, localizeFlowEntries } from "@quirekit/flow-editor/controls";
import type { FlowchartPalettePress } from "@quirekit/flowchart-x6";
import type { FlowchartShape } from "@quirekit/flowchart";
import { Playback, usePlayback } from "./playback";
import { Palette } from "./palette";
import { Navigation, Shortcuts } from "./navigation";
import { renderers } from "./formatting";
import { Tasks } from "../tasks/tasks";
import type { WorkspaceProps } from "./types";

/** @param props - Shared control graph, X6 surface and native panels. @returns Editor shell. */
export function Workspace({ scope, task, title, point, header, navigation, closePanel, close, dismiss }: WorkspaceProps) {
  const [root, setRoot] = useState<HTMLElement | null>(null), [shapes, setShapes] = useState(false);
  const compact = useQuireNarrowLayout(root);
  const { engine, state, locale, items, blocked, locked, host, run, execute } = scope;
  const playback = usePlayback(scope), presentation = scope.options.mode === "presentation";
  const playerVisible = presentation || task === "playback" || playback.open;
  const t = flowEditorText.bind(null, locale), name = title ?? t("流程图");
  const current = useRef(run);
  current.current = run;
  const choose = useCallback((shape: FlowchartShape) => current.current(editor => {
    insertFlowShape(editor, shape, compact); setShapes(false);
  }), [compact]);
  const drag = useCallback((shape: FlowchartShape, event: FlowchartPalettePress) => current.current(editor => editor.beginNodeDrag(shape, event)), []);
  return <section ref={setRoot} className="qk-flow-editor qk-scrollbars" lang={locale} aria-label={name} aria-busy={!engine && !scope.error}>
    {header && <header className="qk-flow-editor__header">
      <div className="qk-flow-editor__identity"><QuireIcon name="workflow" size={20} /><h1>{name}</h1></div>
      <div className="qk-flow-editor__actions">{scope.options.renderActions?.(compact)}</div>
    </header>}
    {!presentation && !(state?.presenting && playback.trace.presentation === "motion") && <div className="qk-flow-editor__toolbar">
      {compact && !playerVisible && <QuireTaskPanel open={shapes} onOpenChange={setShapes} title={t("图形库")} presentation="bottom" maxHeight="min(70dvh, 480px)"
        trigger={<QuireButton variant="outline" disabled={locked} leading={<QuireIcon name="plus" />}>{t("图形库")}</QuireButton>}>
        <Palette locale={locale} compact disabled={locked} choose={choose} />
      </QuireTaskPanel>}
      <QuireToolbar label={t("流程图工具栏")} items={items} renderers={renderers} context={scope} variant="outlined" align="start"
        preserveFocus overflow={compact ? "collapse" : "scroll"} popupPresentation={compact ? "bottom" : "anchored"}
        className="qk-flow-editor__format-toolbar" onExecute={event => execute(event.value, event.payload)} />
    </div>}
    <div className="qk-flow-editor__workspace">
      {!compact && !playerVisible && <Palette locale={locale} disabled={locked} choose={choose} drag={drag} />}
      <div className="qk-flow-editor__canvas">
        <div className="qk-flow-editor__surface" ref={host} />
        {!engine && !scope.error && <div className="qk-flow-editor__loading">{t("正在打开流程图…")}</div>}
        {scope.error && <div className="qk-flow-editor__error" role="alert">{flowEditorFailure(locale, scope.error)}</div>}
        {engine && (navigation.search || navigation.overview) && <div className="qk-flow-navigation-stack">
          {navigation.search && <Navigation scope={scope} task="view-search" close={() => { closePanel("search"); engine.focus(); }} />}
          {navigation.overview && <Navigation scope={scope} task="view-overview" close={() => { closePanel("overview"); engine.focus(); }} />}
        </div>}
      </div>
      {engine && state && playerVisible && <Playback scope={scope} session={playback} close={close} />}
    </div>
    <footer className="qk-flow-editor__footer">
      <span className="qk-flow-editor__hint" role="status">{state?.presenting ? t("空格播放 / 暂停 · → 下一步 · ← 上一步 · Escape 退出演示")
        : state?.paintingFormat ? t("格式刷：点击同类型目标应用格式 · Escape 取消") : ""}</span>
      <div className="qk-flow-editor__view">
        {state && <QuireToolbar label={t("画布视图")} items={localizeFlowEntries(flowViewportToolbar(state, !blocked, navigation), locale)}
          preserveFocus align="start" onExecute={event => execute(event.value)} />}
        {!presentation && <Shortcuts locale={locale} disabled={!!state?.composing} />}
      </div>
    </footer>
    {point && state && <QuireMenu key={point.x + ":" + point.y} open anchorPoint={point} items={localizeFlowEntries(flowContextItems(state), locale)}
      ariaLabel={t("图形操作")} width="250px" initialFocus="menu" onOpenChange={open => { if (!open) dismiss(); }}
      onSelect={value => { dismiss(); execute(value); }} />}
    {engine && state && task && task !== "playback" && <Tasks key={task} scope={scope} task={task} close={close} />}
  </section>;
}
