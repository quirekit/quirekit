import { useEffect, useRef } from "react";
import { editBarModel } from "@quirekit/ui/shared";
import { useQuireKitMessages } from "../providers/context";
import { useControllable } from "../shared/state";
import { QuireToolbar } from "../toolbar/toolbar";
import type { QuireEditBarProps } from "./types";

/** @param props - Keyboard visibility, commands and optional replacement panels. @returns A mobile editing surface. */
export function QuireEditBar({ label, entries, more, panel, defaultPanel = null, keyboard = false, context, portalTarget,
  renderers, renderItem, renderContent, onPanelChange, onKeyboardRequest, onExecute, onOpenChange }: QuireEditBarProps) {
  const [selected, change] = useControllable(panel, defaultPanel, onPanelChange);
  const previous = useRef(keyboard);
  useEffect(() => {
    if (!previous.current && keyboard && selected !== null) change(null);
    previous.current = keyboard;
  }, [keyboard, selected, change]);
  const text = useQuireKitMessages("editBar");
  const { active, items, barExecute } = editBarModel({ entries, panel: selected, keyboard, text, more, portalTarget },
    change, action => onKeyboardRequest?.(action), event => onExecute?.(event));
  const shared = { mode: "mobile", overflow: "visible", popupPresentation: "bottom", variant: "plain",
    ...(portalTarget && { overflowPortalTarget: portalTarget }) } as const;
  return <div className="qk-edit-bar" data-panel={active ? "open" : "closed"}>
    <div className="qk-edit-bar__bar">
      <QuireToolbar {...shared} label={label} items={items} onExecute={barExecute} />
    </div>
    {active && <div className="qk-edit-bar__panel" data-qk-edit-bar-panel="">
      <QuireToolbar {...shared} key={active.value} label={active.label} align="start" rows={active.panel ?? []} renderers={renderers} renderItem={renderItem} renderContent={renderContent}
        context={context} onExecute={e => onExecute?.({ ...e, path: [active.value, ...e.path] })}
        onOpenChange={e => onOpenChange?.({ ...e, path: [active.value, ...e.path] })} />
    </div>}
  </div>;
}
