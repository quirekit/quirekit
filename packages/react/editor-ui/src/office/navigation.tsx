import { useState, type ReactNode } from "react";
import { QuireIcon, QuireIconButton, QuireSegmented, QuireToolbar, type QuireKitToolbarEntry } from "@quirekit/ui-react";
import { EditorToolDialog } from "../overlays/dialogs";

/** @param initial - Initial navigation content. @param compact - Current layout. @returns Desktop rail state and independent mobile sheet state. */
export function useOfficeNavigation(initial:string, compact:boolean) {
  const [panel, show] = useState(initial);
  const [mobile, open] = useState("");
  const active = compact ? mobile : panel;
  const select = compact ? open : show;
  return {active, compact, select, close:() => select(""), toggle:(value:string) => select(active === value ? "" : value)};
}

/** @param props - Active pane, navigation destinations and independent rail actions. @returns Shared outline and thumbnail panel, presented as a sheet on phones. */
export function OfficeNavigation({en, parts, closeLabel, rail, state, tabs, children, onAction, renderMobile}:{
  renderMobile?:(title:string, content:ReactNode, close:()=>void)=>ReactNode;
  parts?:Partial<Record<"rail"|"panel"|"heading"|"tabs"|"close"|"body"|"content"|"mobileContent",string>>;
  closeLabel?:string; en:boolean; rail:readonly QuireKitToolbarEntry[]; state:ReturnType<typeof useOfficeNavigation>;
  tabs:readonly {value:string;label:string}[]; children:ReactNode; onAction?:(key:string)=>void;
}) {
  const {compact,active,select,close} = state;
  const navigation = en ? "Navigation" : "导航窗格";
  const label = en ? "Sidebar" : "侧边栏";
  const content = compact ? parts?.mobileContent : parts?.content;
  const heading = <>
      <QuireSegmented {...parts?.tabs && {className:parts.tabs}} size="sm" label={en ? "Navigation content" : "导航内容"} items={tabs} equal value={active}
        onValueChange={value => { if (value) select(value); }}/>
      {!compact && <QuireIconButton inline className={parts?.close} label={closeLabel ?? (en ? "Close navigation" : "关闭导航窗格")} onClick={close}><QuireIcon name="close"/></QuireIconButton>}
    </>;
  const body = content ? <div className={content}><header className={parts?.heading}>{heading}</header>{children}</div> : <>
    <div className={parts?.heading ?? "qk-office-navigation__header"}>
      {heading}
    </div>
    <div className={parts?.body ?? "qk-layout-grow qk-layout-scroll qk-scrollbars"}>{children}</div>
  </>;
  if (compact && renderMobile) return active ? renderMobile(navigation, body, close) : null;
  if (compact) return active ? <EditorToolDialog show title={navigation} locale={en ? "en" : "zh-CN"} onClose={close}>{body}</EditorToolDialog> : null;
  return <>
    <nav className={parts?.rail ?? "qk-office-rail"} aria-label={label}>
      <QuireToolbar label={label} orientation="vertical" preserveFocus items={rail} onExecute={event => {
        if (event.value === "navigation") active ? close() : select(tabs[0]!.value);
        else onAction?.(event.value);
      }}/>
    </nav>
    {active && <aside className={parts?.panel ?? "qk-office-navigation"} aria-label={navigation}>{body}</aside>}
  </>;
}
