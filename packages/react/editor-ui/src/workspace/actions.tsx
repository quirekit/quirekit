import { CardPortal } from "../overlays/card";
import { forwardRef, useContext } from "react";
import { QuireButton, QuireIcon, QuireIconButton, QuireTooltipRoot, QuireTooltipContent, QuireTooltipTrigger, QuireToolbarAction } from "@quirekit/ui-react";
import type { BookmarkListProps, EditorActionProps, EditorSideToggleProps } from "./types";

/** @param props - Tool state and placement. @param ref - Button used to return focus. @returns Editor action which preserves selection. */
export const EditorUIContextCardAction = forwardRef<HTMLButtonElement, EditorActionProps>(function EditorUIContextCardAction(
  { label, icon, tooltip, tooltipVisible, placement = "top", ...button }, ref
) {
  const portal = useContext(CardPortal);
  const { title, size, busy, color, shape, inline, className, onPointerDown, ...action } = button;
  return <QuireTooltipRoot placement={placement} openDelay={280} {...tooltipVisible !== undefined && { open: tooltipVisible }}>
    <QuireTooltipTrigger asChild>
      {portal ? <QuireToolbarAction {...action} ref={ref} label={label} tooltip={false} data-icon={icon}
        disabled={!!busy || !!action.disabled} className={["qk-editor-context-card__action", className].filter(Boolean).join(" ")}
        onPointerDown={event => { event.preventDefault(); onPointerDown?.(event); }}>
        <QuireIcon name={icon}/>
      </QuireToolbarAction> : <QuireIconButton {...button} ref={ref} label={label} variant="ghost" onMouseDown={event => event.preventDefault()}>
        <QuireIcon name={icon} size={16}/>
      </QuireIconButton>}
    </QuireTooltipTrigger>
    <QuireTooltipContent {...portal && { portalTarget: portal }} content={tooltip ?? title ?? label}/>
  </QuireTooltipRoot>;
});

/** @param props - Current panel and target. @param ref - Focus return target. @returns Side rail or inline toggle. */
export const EditorUISideToggle = forwardRef<HTMLButtonElement, EditorSideToggleProps>(function EditorUISideToggle(
  { active, inline, controls, onToggle, label, icon, disabled }, ref
) {
  return <div className={inline ? "qk-editor-inline-toggle" : "qk-editor-side-toggle"}>
    <QuireTooltipRoot placement={inline ? "bottom" : "left"} openDelay={420}>
      <QuireTooltipTrigger asChild>
        <QuireIconButton ref={ref} label={label} variant="ghost" size={inline ? "md" : "sm"} disabled={disabled}
          aria-pressed={active} aria-expanded={active} aria-controls={controls} onMouseDown={event => event.preventDefault()} onClick={onToggle}>
          <QuireIcon name={icon} size={16}/>
        </QuireIconButton>
      </QuireTooltipTrigger>
      <QuireTooltipContent content={label}/>
    </QuireTooltipRoot>
  </div>;
});

/** @param props - User-visible destinations and permission checks. @returns Bookmark navigation and guarded removal. */
export function EditorUIBookmarkList({ entries, goToLabel, deleteLabel, emptyPreview, busy, readOnly, onNavigate, onRemove }: BookmarkListProps) {
  return <ul className="qk-editor-bookmarks" data-field="bookmark-list">
    {entries.map(entry => <li key={entry.name} className="qk-layout-row-tight">
      <QuireButton variant="text" className="qk-editor-bookmarks__target qk-layout-grow" title={goToLabel}
        disabled={busy} data-action="bookmark-goto" onClick={() => onNavigate(entry.name)}>
        <span className="qk-layout-truncate">{entry.name}</span>
        <span className="qk-layout-truncate qk-layout-caption">{entry.preview || emptyPreview}</span>
      </QuireButton>
      <QuireIconButton size="xs" className="qk-editor-bookmarks__delete" label={deleteLabel} title={deleteLabel}
        disabled={busy || readOnly || !onRemove} data-action="bookmark-delete" onClick={() => onRemove?.(entry.name)}>
        <QuireIcon name="trash"/>
      </QuireIconButton>
    </li>)}
  </ul>;
}
