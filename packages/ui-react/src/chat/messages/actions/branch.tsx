import { useRef } from "react";
import { useQuireKitMessages } from "../../../providers/context";
import { cx } from "../../../shared/classes";
import { FocusBoundary } from "../shared/focus";
import { QuireChatMessageAction } from "./action";
import type { QuireChatMessageBranchProps } from "./types";

/** @param props - Ordered stable branch IDs. @returns Navigation without guessing a selection when IDs are invalid. */
export function QuireChatMessageBranch({ branch, messageId, disabled = false, onChange, className,
  ...rest }: QuireChatMessageBranchProps) {
  const labels = useQuireKitMessages("chat").message;
  const position = useRef<HTMLSpanElement>(null);
  const { ids, selectedId } = branch;
  if (ids.length < 2) return null;
  const index = ids.indexOf(selectedId);
  const valid = index >= 0 && new Set(ids).size === ids.length && ids.every(id => id.length > 0);

  /** @param delta - Previous or next sibling in the supplied order. */
  function move(delta: -1 | 1) {
    const branchId = ids[index + delta];
    if (valid && !disabled && branchId !== undefined) onChange?.({ branchId, ...(messageId !== undefined && { messageId }) });
  }

  return <FocusBoundary {...rest} disabledTarget={position} className={cx("qk-chat-branch", className)}>
    <QuireChatMessageAction action={{ id: "previous", label: labels.previousBranch, icon: "chevronLeft",
      disabled: disabled || !valid || index === 0 }} tooltip={false} onAction={() => move(-1)} />
    <span ref={position} className="qk-chat-branch__position qk-steady-value"
      data-widest={valid ? labels.branchPosition(ids.length, ids.length) : undefined} tabIndex={-1} aria-live="polite" dir={valid ? "ltr" : undefined}>
      {valid ? labels.branchPosition(index + 1, ids.length) : labels.branchUnavailable}
    </span>
    <QuireChatMessageAction action={{ id: "next", label: labels.nextBranch, icon: "chevronRight",
      disabled: disabled || !valid || index === ids.length - 1 }} tooltip={false} onAction={() => move(1)} />
  </FocusBoundary>;
}
