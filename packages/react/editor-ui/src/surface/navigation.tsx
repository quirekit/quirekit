import { QuireIcon, QuireIconButton } from "@quirekit/ui-react";
import { pageNavigation } from "./pages";

/** @param props - Zero-based viewport and its navigation authority. @returns A non-editable page counter and bounded page controls. */
export function EditorPageNavigation({page,total,en,goTo,disabled,children}:{
  page:number; total:number; en:boolean; goTo:(page:number)=>void; disabled?:boolean; children?:import("react").ReactNode;
}) {
  return <footer className="qk-editor-status-bar">
    <div className="qk-layout-row">{pageNavigation(page,total,en).map(item => item.text
      ? <span key={item.value} aria-live="polite">{item.text}</span>
      : <QuireIconButton key={item.value} label={item.label} disabled={!!disabled || item.disabled}
          onClick={() => goTo(page + (item.value === "next" ? 1 : -1))}><QuireIcon name={item.icon!}/></QuireIconButton>)}</div>
    {children}
  </footer>;
}
