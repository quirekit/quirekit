import { useLayoutEffect, useRef, useState } from "react";
import { QuireButton } from "../button/button";
import { QuirePopoverContent, QuirePopoverDescription, QuirePopoverRoot, QuirePopoverTitle, QuirePopoverTrigger } from "../popover/popover";
import { useQuireKitMessages } from "../providers/context";
import { useModalOwner } from "../providers/modal";
import { useTaskRequests } from "../shared/requests";
import { useControllable } from "../shared/state";
import type { QuirePopconfirmProps } from "./types";

/** @param props - Action, safe focus destination and close acknowledgement. @returns Confirmation with retryable failures. */
export function QuirePopconfirm({ open, defaultOpen = false, onOpenChange, disabled = false, title, description, placement = "bottom-start",
  showArrow = true, finalFocusEl, confirmLabel, danger, errorText, onCancel, onConfirm, onConfirmError, confirmAction, children }: QuirePopconfirmProps) {
  const owner = useModalOwner();
  const [requested, change] = useControllable(open, defaultOpen, onOpenChange);
  const visible = requested && !disabled && owner.ready;
  const labels = useQuireKitMessages("popconfirm");
  const [failed, fail] = useState(false);
  const cancel = useRef<HTMLButtonElement>(null);
  const { controller, submitting } = useTaskRequests(visible);
  useLayoutEffect(() => { fail(false); }, [visible]);
  /** @param next - Trigger or dismissal intent. */
  function interact(next: boolean) {
    if (disabled || !owner.ready || submitting || next === visible) return;
    change(next);
    if (!next) onCancel?.();
  }
  /** Retain the surface on refusal or failure, ignoring completions from a closed session. */
  async function confirm() {
    const context = controller.startSubmission();
    if (!context) return;
    fail(false);
    let result: void | boolean;
    try { result = await confirmAction?.(context); }
    catch (error) {
      if (controller.isCurrent(context, "submission")) {
        controller.finishSubmission(context);
        fail(true);
        onConfirmError?.(error);
      }
      return;
    }
    if (!controller.isCurrent(context, "submission")) return;
    controller.finishSubmission(context);
    if (result === false) return;
    onConfirm?.();
    if (controller.snapshot().sessionId === context.sessionId) change(false);
  }
  return <QuirePopoverRoot open={visible} onOpenChange={interact} placement={placement} closeOnEscape={!submitting}
    closeOnInteractOutside={!submitting} initialFocusEl={() => cancel.current} {...(finalFocusEl && { finalFocusEl })}>
    <QuirePopoverTrigger asChild disabled={disabled} aria-disabled={disabled || undefined}>{children}</QuirePopoverTrigger>
    <QuirePopoverContent className="qk-popconfirm" border="subtle" showArrow={showArrow} aria-busy={submitting || undefined}>
      <QuirePopoverTitle>{title}</QuirePopoverTitle>
      {description && <QuirePopoverDescription>{description}</QuirePopoverDescription>}
      {failed && <p className="qk-popconfirm__error" role="alert">{errorText ?? labels.error}</p>}
      <div className="qk-popconfirm__actions">
        <QuireButton ref={cancel} variant="soft" disabled={submitting} onClick={() => interact(false)}>{labels.cancel}</QuireButton>
        <QuireButton variant="solid" color={danger ? "danger" : "primary"} busy={submitting} onClick={confirm}>{confirmLabel ?? labels.confirm}</QuireButton>
      </div>
    </QuirePopoverContent>
  </QuirePopoverRoot>;
}
