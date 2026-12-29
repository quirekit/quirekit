import { useCallback, useId, useRef, useState } from "react";
import { EditorUISideToggle } from "../workspace/actions";
import type { EditorAssistantLayout, EditorAssistantOptions } from "./types";

/**
 * @param options - Document assistant supplied by the application.
 * @returns A retained panel and the matching desktop and phone entry points.
 */
export function useEditorAssistant({ enabled, hidden, compact, label, className, layouts, render }: EditorAssistantOptions) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const [state, setState] = useState<"initial" | "open" | "closed">("initial");
  const [position, select] = useState<EditorAssistantLayout>("side");
  const active = enabled && !hidden && state === "open";
  const layout = layouts?.includes(position) ? position : "side";
  const close = useCallback(() => {
    setState("closed");
    trigger.current?.focus({preventScroll:true});
  }, []);
  const toggle = useCallback(() => setState(value => value === "open" ? "closed" : "open"), []);
  const control = enabled && !hidden && <EditorUISideToggle icon="bot" ref={trigger} label={label} inline={compact}
    {...state !== "initial" && {controls:id}} active={active} onToggle={toggle}/>;
  const panel = enabled && state !== "initial" && <aside id={id} aria-label={label} hidden={!active} data-compact={compact || undefined}
      data-qk-chat-resize="parent" data-chat-layout={layout} className={["qk-editor-assistant", className].filter(Boolean).join(" ")}>
      {render({close, layout, setLayout:select})}
    </aside>;
  const end = enabled && <>
    {panel}
    {!compact && control}
  </>;
  return { active, toggle, close, end, control, panel, mobileAction:compact && control };
}
