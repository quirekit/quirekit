import { useLocaleContext } from "@ark-ui/react/locale";
import { chatActionPresentation, chatStateIcon } from "@quirekit/ui/shared";
import { memo, useEffect, useRef, useState } from "react";
import { QuireShimmer } from "../../../display";
import { useQuireKitMessages } from "../../../providers/context";
import { QuireIcon } from "../../../providers/icon";
import { cx } from "../../../shared/classes";
import { QuireChatMessageBranch } from "../actions/branch";
import { QuireChatMessageActions } from "../actions/group";
import { FocusBoundary } from "../shared/focus";
import { splitBindings } from "./bindings";
import { QuireChatMessagePart } from "./part";
import type { QuireChatMessageProps } from "./types";

// A token appended to the tail must not re-render stable host content or tool bodies.
const StablePart = memo(QuireChatMessagePart);

/** @param props - Authored message and accepted branch. @returns One accessible message, retaining its children by stable identity. */
export function QuireChatMessage(props: QuireChatMessageProps) {
  const { dir } = useLocaleContext();
  const { bindings, rest } = splitBindings(props);
  const { author, messageId, align = "start", variant = "plain", showHeader = false, meta, parts, state = "complete",
    statusText, copyText, actions, branch, actionsVisibility = "auto", latest = true, onBranchChange, onCopy, onCopyError,
    children, avatar, header, status, renderActions, className, ...native } = rest;
  const text = useQuireKitMessages("chat");
  const identity = JSON.stringify([messageId, branch?.selectedId]);
  const label = statusText ?? (state === "complete" ? "" : text.status[state]);
  const { active, available, reveal } = chatActionPresentation({ actions, state, visibility: actionsVisibility, latest });
  const hasActions = !!renderActions || (!active && !!copyText) || available.length > 0;
  const sideCopy = align === "end" && variant === "soft" && !!copyText && parts?.length === 1 &&
    parts[0]?.kind === "text" && !meta && !branch && !actions?.length && !renderActions && children == null && !active;
  const [announcement, setAnnouncement] = useState("");
  const previous = useRef({ identity, state, statusText });
  useEffect(() => {
    // Historical messages stay silent. Only state changes within the current branch are live.
    const last = previous.current;
    if (last.identity !== identity) setAnnouncement("");
    else if (last.state !== state || last.statusText !== statusText) setAnnouncement(label);
    previous.current = { identity, state, statusText };
  }, [identity, state, statusText, label]);

  return <FocusBoundary {...native} as="article" className={cx("qk-chat-message", className)} dir={dir}
    data-align={align} data-variant={variant} data-state={state} data-message-id={messageId}
    data-actions-visibility={actionsVisibility} aria-label={author} tabIndex={-1}>
    <div className="qk-chat-message__body" data-side-copy={sideCopy || undefined}>
      {showHeader && <div className="qk-chat-message__header">
        {avatar != null && <span className="qk-chat-message__avatar">{avatar}</span>}
        {header ?? <span>{author}</span>}
      </div>}
      {(children != null || !!parts?.length) && <div key={identity} className="qk-chat-message__content"
        data-mode={children != null ? "slot" : "parts"}>
        {children ?? parts?.map(part => <StablePart key={part.id} part={part} messageId={messageId}
          showTextStatus={part.kind !== "text" || part.state !== state || (!label && status == null)} {...bindings} />)}
      </div>}
      {(status != null || label) && <div className="qk-chat-message__status" data-state={state}>
        {status ?? (active ? <QuireShimmer text={label} /> : <><QuireIcon name={chatStateIcon(state)} size={16} /><span>{label}</span></>)}
      </div>}
      {(hasActions || meta || (branch?.ids.length ?? 0) > 1) && <div className="qk-chat-message__footer" data-reveal={reveal || undefined}>
        {branch && branch.ids.length > 1 && <QuireChatMessageBranch branch={branch} messageId={messageId}
          disabled={active} onChange={onBranchChange} />}
        {hasActions && <div className="qk-chat-message__actions">
          {renderActions ? renderActions({ latest, visibility: actionsVisibility }) : <QuireChatMessageActions key={identity}
            messageId={messageId} actions={actions} copyText={copyText} state={state} latest={latest}
            visibility={actionsVisibility} onAction={bindings.onAction} onCopy={onCopy} onCopyError={onCopyError} />}
        </div>}
        {meta && <span className="qk-chat-message__meta" dir="auto">{meta}</span>}
      </div>}
    </div>
    <span className="sr-only" role="status" aria-live="polite">{announcement}</span>
  </FocusBoundary>;
}
