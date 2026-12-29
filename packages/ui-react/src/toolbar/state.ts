import { useLayoutEffect, useRef, useState } from "react";
import type { QuireKitToolbarEntry, QuireKitToolbarExecuteEvent } from "@quirekit/ui/shared";
import type { QuireKitToolbarRendererScope, ToolbarConfig } from "./types";

/**
 * Owns the popup state of one control and checks its intents against the current entry.
 * @param item - Current entry.
 * @param path - Its identity path.
 * @param disabled - Availability of the enclosing groups.
 * @param config - Receivers and host context of the toolbar.
 * @returns State and callbacks shared by the row's controls and panels opened from a menu.
 */
export function useToolbarEntry(item: QuireKitToolbarEntry, path: readonly string[], disabled: boolean, config: ToolbarConfig) {
  const [open, update] = useState(item.expanded ?? false);
  const blocked = !!(item.disabled || disabled || item.hidden);
  const locked = blocked || !!item.disclosureDisabled;
  const expanded = !locked && (item.expanded ?? open);
  const pending = useRef<boolean | undefined>(undefined);
  const active = useRef(false);
  useLayoutEffect(() => { active.current = true; return () => { active.current = false; }; }, []);
  /** @param next - Requested state. Ignore duplicate requests from composed trigger handlers. */
  function change(next: boolean) {
    if (!active.current || (next && locked) || next === pending.current || next === (item.expanded ?? open)) return;
    pending.current = next;
    queueMicrotask(() => { pending.current = undefined; });
    update(next); config.onOpenChange?.({ item, path, expanded: next });
  }
  useLayoutEffect(() => {
    if (locked && (item.expanded ?? open)) change(false);
    else if (item.expanded !== undefined) update(item.expanded);
  }, [locked, item.expanded]);
  /** @param source - Activation route. @param value - Command key. @param payload - Host argument. @param nativeEvent - Origin. @param pressed - Next toggle state. */
  function dispatch(source: QuireKitToolbarExecuteEvent["source"], value = item.value, payload = item.payload, nativeEvent?: Event, pressed?: boolean) {
    if (!active.current || blocked || (source === "action" && item.actionDisabled) || (source === "popup" && !expanded)) return;
    config.onExecute?.({ item, source, path: source === "menu" ? [...path, value] : path, value, payload,
      ...(nativeEvent && { nativeEvent }), ...(pressed !== undefined && { pressed }) });
  }
  const scope: QuireKitToolbarRendererScope = { item, path, context: config.context, disabled: blocked, expanded, setExpanded: change,
    execute: (payload, event) => dispatch(item.kind === "custom" ? "custom" : "popup", item.value, payload, event) };
  return { blocked, locked, expanded, change, dispatch, scope };
}
