import { useLayoutEffect, useRef, type CSSProperties } from "react";
import { toolbarPopupContent, type QuireKitToolbarEntry, type QuireKitToolbarExecuteEvent, type QuireKitToolbarOpenChangeEvent } from "@quirekit/ui/shared";
import { cx } from "../../shared/classes";
import { QuirePopoverContent } from "../../popover/popover";
import { useToolbarEntry } from "../state";
import type { ToolbarConfig } from "../types";

/** Inputs of a panel opened from a menu row. */
interface ControlPanelProps {
  /** Control behind the row. */
  readonly item: QuireKitToolbarEntry;
  /** Its identity path, as in the row. */
  readonly path: readonly string[];
  /** Requested visibility. */
  readonly open: boolean;
  /** Renderers and receivers of the toolbar. */
  readonly config: ToolbarConfig;
  /** The host or the panel ended the task. */
  readonly onClose: () => void;
}

/** @param props - Control behind a menu row. @returns Its panel, placed by the menu's own trigger. */
export function ControlPanel({ item, path, open, config, onClose }: ControlPanelProps) {
  const { Toolbar, renderers, renderItem, renderContent, context, onExecute, onOpenChange } = config;
  const { expanded, change, scope } = useToolbarEntry(item, path, false, config);
  const shown = useRef(false);
  useLayoutEffect(() => { change(open); }, [open]);
  useLayoutEffect(() => {
    if (shown.current && !expanded) onClose();
    shown.current = expanded;
  }, [expanded]);
  const { class: className, style, ...attributes } = toolbarPopupContent(item).content;
  const Content = item.contentRenderer && renderers?.[item.contentRenderer];
  // A custom control without a separate body keeps its own presentation inside the panel.
  const control = item.kind === "custom" && !item.contentRenderer;
  /** @param event - Event of the lone control. @returns The same event under the row's path. */
  function located<T extends QuireKitToolbarExecuteEvent | QuireKitToolbarOpenChangeEvent>(event: T): T {
    return { ...event, path: [...path.slice(0, -1), ...event.path] };
  }
  return <QuirePopoverContent {...attributes} className={cx(control && "qk-toolbar__overflow-popover", className)} aria-label={item.label} showArrow={false}
    style={style as CSSProperties}>
    {expanded && (control ? <div><Toolbar label={item.label} items={[item]} {...{ renderers, renderItem, renderContent, context }} overflow="visible" align="start"
      className="qk-toolbar--overflow-panel" onExecute={event => onExecute?.(located(event))} onOpenChange={event => onOpenChange?.(located(event))} /></div>
      : Content ? <Content scope={scope} /> : renderContent?.(scope))}
  </QuirePopoverContent>;
}
