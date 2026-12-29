import { QuireButton } from "../../../button/button";
import { useQuireKitMessages } from "../../../providers/context";
import { QuireIcon } from "../../../providers/icon";
import { cx } from "../../../shared/classes";
import { FocusBoundary } from "../shared/focus";
import type { QuireChatConfirmationProps } from "./types";

/** @param props - Host-owned request and state. @returns Explicit decision actions until the request is settled. */
export function QuireChatConfirmation({ requestId, title, description, state, stateLabel, error, intent = "permission",
  children, onDecide, className, ...rest }: QuireChatConfirmationProps) {
  const labels = useQuireKitMessages("chat").confirmation[intent];
  const actionable = state === "pending" || state === "failed";
  return <FocusBoundary {...rest} as="section" className={cx("qk-chat-decision", "qk-chat-confirmation", className)}
    data-intent={intent} data-state={state} aria-label={title} tabIndex={-1}>
    <div className="qk-chat-decision__heading">
      <strong className="qk-chat-decision__title">{intent === "review" && <QuireIcon name="fileCheck" size={16} />}{title}</strong>
      <span className="qk-chat-decision__state" data-state={state} role="status">{stateLabel || labels[state]}</span>
    </div>
    {description && <p className="qk-chat-decision__description">{description}</p>}
    {children}
    {state === "failed" && <p className="qk-chat-decision__error" role="alert">{error || labels.failed}</p>}
    {(actionable || state === "submitting") && <div className="qk-chat-decision__actions">
      <QuireButton size="sm" color="primary" variant="solid" busy={state === "submitting"} disabled={!actionable}
        onClick={() => { if (actionable) onDecide?.({ requestId, decision: "approve" }); }}>{labels.approve}</QuireButton>
      <QuireButton size="sm" variant="ghost" disabled={!actionable}
        onClick={() => { if (actionable) onDecide?.({ requestId, decision: "reject" }); }}>{labels.reject}</QuireButton>
    </div>}
  </FocusBoundary>;
}
