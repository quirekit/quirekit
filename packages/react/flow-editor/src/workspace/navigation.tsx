import { Fragment, useEffect, useRef, useState } from "react";
import { QuireButton, QuireDialogContent, QuireDialogRoot, QuireDialogTrigger, QuireIcon, QuireIconButton, QuireInput, QuireKbd } from "@quirekit/ui-react";
import { createFlowSearch, emptyFlowSearch, flowEditorFailure, flowEditorText, flowSearchHint, flowShortcutColumns, platformKeys } from "@quirekit/flow-editor/controls";
import type { PanelProps } from "./types";

/** @param props - Active graph and transient navigation mode. @returns Search or overview panel. */
export function Navigation({ scope, task, close }: PanelProps) {
  const engine = scope.engine!, overview = task === "view-overview";
  const t = flowEditorText.bind(null, scope.locale);
  const [result, publish] = useState(emptyFlowSearch);
  const search = useRef<ReturnType<typeof createFlowSearch> | undefined>(undefined);
  const root = useRef<HTMLElement>(null), surface = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (overview) return surface.current ? engine.mountOverview(surface.current) : undefined;
    const session = createFlowSearch(engine, publish);
    search.current = session;
    root.current?.querySelector("input")?.focus();
    return () => { session.dispose(); search.current = undefined; };
  }, [engine, overview]);
  return <section ref={root} aria-label={t(overview ? "画布缩略图" : "查找图形")}
    className={"qk-flow-navigation " + (overview ? "qk-flow-overview" : "qk-flow-search")}
    onKeyDown={event => {
      if (!overview) search.current?.key(event.nativeEvent, close);
      else if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); close(); }
    }}>
    <header><strong>{t(overview ? "缩略图" : "查找图形")}</strong><QuireIconButton inline className="qk-panel-close" label={t(overview ? "关闭缩略图" : "关闭查找")}
      onClick={close}><QuireIcon name="close" /></QuireIconButton></header>
    {overview ? <><div ref={surface} className="qk-flow-overview__surface" /><p className="qk-flow-navigation__hint">{t("单击定位 · 方向键平移")}</p></> : <>
      <QuireInput value={result.query} onValueChange={value => search.current?.query(value)} aria-label={t("查找画布文字")} placeholder={t("图形文字、字段或类成员")} maxLength={1000} />
      <p className="qk-flow-navigation__hint" role="status">{flowSearchHint(result, scope.locale)}</p>
      <div className="qk-flow-search__results">{result.items.map(hit => <QuireButton key={hit.id} variant="ghost" className="qk-flow-search__result"
        aria-label={t("定位：{title}", { title: hit.title })} onClick={() => search.current?.locate(hit.id)}>
        <span><strong>{hit.title}</strong><small>{hit.preview}</small></span></QuireButton>)}</div>
      {result.error && <p role="alert">{flowEditorFailure(scope.locale,result.error)}</p>}
    </>}
  </section>;
}

/** @param props - Workspace locale and composition guard. @returns Public shortcut catalog. */
export function Shortcuts({ locale, disabled }: { locale: string; disabled: boolean }) {
  const t = flowEditorText.bind(null, locale);
  return <QuireDialogRoot lazyMount unmountOnExit><QuireDialogTrigger asChild>
    <QuireIconButton label={t("快捷键与操作")} size="sm" disabled={disabled} className="qk-flow-shortcuts-trigger"><QuireIcon name="keyboard" /></QuireIconButton>
  </QuireDialogTrigger><QuireDialogContent title={t("快捷键与操作")} description={t("点击画布后使用编辑快捷键；输入文字时，按键由文本框处理。")} size="large"
    status={<span>{t("⌘ 为 Mac 的 Command 键；Windows / Linux 使用 Ctrl。只读或锁定时，修改操作不可用。")}</span>}>
    <div className="qk-flow-shortcuts qk-layout-panel">{flowShortcutColumns.map((column, index) =>
      <div key={index} className="qk-flow-shortcuts__column qk-layout-panel">
        {column.map(group => <section key={group.title} aria-label={t(group.title)}><h3>{t(group.title)}</h3>
          <dl>{group.items.map(item => <div className="qk-flow-shortcuts__row qk-layout-row" key={item.label}>
            <dt>{t(item.label)}</dt><dd>{item.keys?.map((keys, index) => <Fragment key={keys.join("-")}>
              {!!index && <span className="qk-flow-shortcuts__or">{t("或")}</span>}
              <QuireKbd keys={keys.map(key => platformKeys(t(key)))} /></Fragment>)}
              {item.gesture && <span className="qk-flow-shortcuts__gesture">{t(item.gesture)}</span>}</dd>
          </div>)}</dl></section>)}
      </div>)}</div>
  </QuireDialogContent></QuireDialogRoot>;
}
