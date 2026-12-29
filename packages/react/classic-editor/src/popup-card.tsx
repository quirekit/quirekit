import { QuireCard, QuireToolbar } from "@quirekit/ui-react";
import type { ClassicEditorPopupCardProps } from "./types";

/** @param props - Slot content of the anchored menu card.
 * @returns The same action and form containers as the Classic popup menu. */
export function ClassicEditorPopupCard({surfaceClass,leading,label,items,onExecute,children}:ClassicEditorPopupCardProps) {
  return <QuireCard variant="raised" density="compact" role="dialog" aria-label={label} data-state="open"
    className={["qk-classic-editor__popup-menu qk-classic-editor__popup-menu-card",surfaceClass,
      children && "has-body"].filter(Boolean).join(" ")} onPointerDown={event=>event.stopPropagation()}>
    <div className="qk-classic-editor__popup-menu-header">
      <div className="qk-classic-editor__popup-menu-leading">{leading}</div>
      <span className="qk-classic-editor__popup-menu-divider" aria-hidden="true"/>
      <QuireToolbar className="qk-classic-editor__popup-menu-actions" label={label} variant="plain" align="start"
        overflow="visible" preserveFocus items={items} onExecute={({value})=>onExecute(value)}/>
    </div>
    {children && <div className="qk-classic-editor__popup-menu-body">{children}</div>}
  </QuireCard>;
}
