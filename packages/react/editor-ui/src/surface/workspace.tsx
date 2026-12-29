import { createContext, useContext, useState } from "react";
import { QuireLocaleProvider, QuireThemeProvider, QuireToolbar, useQuireNarrowLayout } from "@quirekit/ui-react";
import type { EditorWorkspaceProps } from "./types";

const CompactContext = createContext(false);

/** @param props - Command projection inside a workspace header. @returns The shared responsive toolbar. */
export function EditorWorkspaceToolbar({label, items, renderItem, onAction}: Pick<EditorWorkspaceProps, "label" | "items" | "renderItem" | "onAction">) {
  const narrow = useContext(CompactContext);
  return items?.length ? <div className="qk-editor-workspace__toolbar"><QuireToolbar label={label} variant="outlined" preserveFocus align="start"
        mode={narrow ? "mobile" : "desktop"} overflow={narrow ? "collapse" : "scroll"}
        popupPresentation={narrow ? "bottom" : "anchored"} items={items} renderItem={renderItem} onExecute={event => onAction?.(event.value, event.payload)} /></div> : null;
}

/** @param props - Shared chrome and product content. @returns A bounded, container-responsive work area. */
export function EditorWorkspace({ compact, className, parts, label, items, height, theme, locale, onAction, renderItem, actions, header, footer, start, end, viewportHeader, children, status }: EditorWorkspaceProps) {
  const [root, setRoot] = useState<HTMLElement | null>(null);
  const measured = useQuireNarrowLayout(compact === undefined ? root : null, 560);
  const narrow = compact ?? measured;
  const surface = <QuireThemeProvider theme={theme}>
    <section ref={setRoot} aria-label={label} className={["qk-editor-workspace qk-layout-column qk-layout-fill qk-layout-clip",className].filter(Boolean).join(" ")} data-compact={narrow || undefined} data-mobile={narrow || undefined} style={{height}}>
      <CompactContext.Provider value={narrow}>
        {header}
        <EditorWorkspaceToolbar label={label} items={items} renderItem={renderItem} onAction={onAction}/>
      </CompactContext.Provider>
      {actions && <div className="qk-editor-workspace__actions">{actions}</div>}
      {status}
      <div className={parts?.body ?? "qk-editor-workspace__body"}>
        {start}
        <div className={parts?.center ?? "qk-editor-workspace__center"}>
          {viewportHeader}
          <div className="qk-scrollbars qk-editor-workspace__viewport">{children}</div>
        </div>
        {end}
      </div>
      {footer}
    </section>
  </QuireThemeProvider>;
  return !locale ? surface : <QuireLocaleProvider locale={locale}>{surface}</QuireLocaleProvider>;
}
