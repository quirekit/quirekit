import { useImperativeHandle, useLayoutEffect, useReducer, useRef } from "react";
import type { QuireKitTaskCloseReason, QuireKitTaskCloseRequest } from "@quirekit/ui/shared";
import { useModalOwner } from "../providers/modal";
import { useAdaptivePresentation } from "../shared/presentation";
import { useControllable } from "../shared/state";
import { useTaskRequests } from "../shared/requests";
import type { QuireTaskPanelProps } from "./types";

/** @param props - Visibility, owner and close guard. @returns One lifecycle shared by the desktop and mobile views. */
export function useTask(props: QuireTaskPanelProps) {
  const [requested, change] = useControllable(props.open, props.defaultOpen ?? false, props.onOpenChange);
  const owner = useModalOwner();
  const trigger = useRef<HTMLElement>(null);
  const target = useRef<HTMLElement>(null);
  const keyboard = useRef(false);
  const origin = useRef<QuireKitTaskCloseReason | null>(null);
  // A controlled close can commit after the current microtask. Retire the reason
  // with its React batch, even when the host declines to change visibility.
  const [attempt, recordAttempt] = useReducer((count: number) => count + 1, 0);
  const guard = useRef(false);
  const visible = !!(requested && owner.ready && !props.disabled);
  const presentation = useAdaptivePresentation(target, props.presentation, visible);
  const open = presentation.ready && visible;
  const { controller, submitting, sessionId } = useTaskRequests(open);
  const last = useRef<string | null>(null);
  const busy = !!props.busy || submitting;
  useLayoutEffect(() => {
    if (props.disabled && props.open === undefined && requested) change(false);
    const current = controller.snapshot().sessionId;
    if (open && current && !last.current) props.onVisibilityChange?.(true);
    if (!open && last.current) {
      const reason = !owner.ready ? "owner-hidden" : props.disabled ? "disabled" : origin.current ?? "host-close";
      if (reason !== "action") props.onCancel?.({ reason, sessionId: last.current });
      props.onVisibilityChange?.(false);
    }
    last.current = current;
    origin.current = null;
  }, [open, props.disabled, owner.ready, controller, attempt]);
  /** @param reason - Dismissal owner. @returns Whether the request reached the host. */
  function requestClose(reason: QuireKitTaskCloseReason = "programmatic") {
    if (!open || guard.current || origin.current || props.busy || controller.snapshot().submission) return false;
    let prevented = false;
    const request: QuireKitTaskCloseRequest = {
      reason, get defaultPrevented() { return prevented; }, preventDefault() { prevented = true; }
    };
    guard.current = true;
    try { props.onCloseRequest?.(request); } finally { guard.current = false; }
    if (prevented) return false;
    origin.current = reason;
    if (props.open !== undefined) recordAttempt();
    change(false);
    return true;
  }
  useImperativeHandle(props.ref, () => ({ requestClose }));
  /** Accept opening only while this target has a usable owner. */
  function requestOpen() {
    if (!props.disabled && owner.ready && !open) change(true);
  }
  return { open, requestOpen, requestClose, trigger, target, keyboard, controller, submitting, busy, sessionId,
    disabled: !!props.disabled, presentation: presentation.resolved, bottom: presentation.resolved === "bottom",
    completeExit: presentation.completeExit, restore: owner.open && (props.restoreFocus ?? true) };
}
