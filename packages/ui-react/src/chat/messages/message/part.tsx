import { memo } from "react";
import { useLocaleContext } from "@ark-ui/react/locale";
import { actionState, localActions } from "@quirekit/ui/shared";
import { QuireAttachments, QuireSources } from "../../../content";
import { QuireAlert } from "../../../display";
import { useQuireKitMessages } from "../../../providers/context";
import { cx } from "../../../shared/classes";
import { QuireChatMessageActions } from "../actions/group";
import { QuireChatConfirmation } from "../decision/confirmation";
import { QuireChatQuestion } from "../decision/question";
import { QuireChatReasoning, QuireChatTool } from "../process/steps";
import { FocusBoundary } from "../shared/focus";
import { splitBindings } from "./bindings";
import type { QuireChatMessagePartProps } from "./types";

/** @param props - Host part and supported renderers. @returns The appropriate body with identity-preserving event details. */
function PartBody(props: QuireChatMessagePartProps) {
  const { part, messageId, open, defaultOpen = false, onOpenChange, onAction, showTextStatus = true } = props;
  const text = useQuireKitMessages("chat");
  const scope = { ...(messageId !== undefined && { messageId }), partId: part.id };
  const disclosure = { messageId, open, defaultOpen, onOpenChange, onAction };
  switch (part.kind) {
    case "text": return <>
      {props.renderText ? props.renderText({ part }) : <div className="qk-chat-part__text" dir="auto">{part.text}</div>}
      {showTextStatus && (part.state === "stopped" || part.state === "error") &&
        <div className="qk-chat-part__hint">{text.status[part.state]}</div>}
    </>;
    case "reasoning": return <QuireChatReasoning {...disclosure} part={part}>{props.renderReasoning}</QuireChatReasoning>;
    case "tool": return <QuireChatTool {...disclosure} part={part}
      renderInput={props.renderToolInput} renderOutput={props.renderToolOutput} />;
    case "attachment": return <QuireAttachments items={part.items} layout={part.layout} preview={part.preview} label={part.label}
      onAction={details => props.onAttachmentAction?.({ ...details, messageId, partId: part.id })} />;
    case "sources": return <QuireSources sources={part.sources} {...(part.title !== undefined && { title: part.title })}
      open={open} defaultOpen={defaultOpen} onOpenChange={next => onOpenChange?.(next)}
      onNavigate={details => props.onSourceNavigate?.({ ...details, ...scope })} />;
    case "confirmation": {
      const { kind, id, actions, ...confirmation } = part;
      return <QuireChatConfirmation {...confirmation} onDecide={details => props.onConfirmationDecision?.({ ...details, ...scope })} />;
    }
    case "question": {
      const { kind, id, actions, ...question } = part;
      return <QuireChatQuestion {...question} onDraftChange={answers => props.onQuestionDraftChange?.({ answers, ...scope })}
        onOpen={details => props.onQuestionOpen?.({ ...details, ...scope })}
        onSubmit={details => props.onQuestionSubmit?.({ ...details, ...scope })} />;
    }
    case "notice": return <QuireAlert title={part.title} description={part.description} color={part.color ?? "neutral"} variant="subtle" />;
    case "custom": return props.renderCustom ? props.renderCustom({ part })
      : <QuireAlert title={part.name} description={part.fallback} color="neutral" variant="subtle" />;
    default: return <QuireAlert title={text.part.unsupported} color="neutral" variant="subtle" />;
  }
}

// Ark may publish a fresh direction context even when locale and part data are unchanged.
const StableBody = memo(PartBody);

/** @param props - A single stable part. @returns A focus boundary retaining local state across streamed updates. */
export function QuireChatMessagePart(props: QuireChatMessagePartProps) {
  const { dir } = useLocaleContext();
  const { rest } = splitBindings(props);
  const { part, messageId, open, defaultOpen, showTextStatus, onOpenChange, className, ...native } = rest;
  const identity = JSON.stringify([messageId, part.id, part.kind]);
  const state = "state" in part ? part.state ?? "complete" : "complete";
  return <FocusBoundary {...native} className={cx("qk-chat-part", className)} dir={dir} tabIndex={-1}
    data-part-id={part.id} data-kind={part.kind} data-state={state}>
    <div key={identity} className="qk-chat-part__content">
      <StableBody {...props} />
      {part.kind !== "reasoning" && part.kind !== "tool" && !!part.actions?.length &&
        <QuireChatMessageActions actions={localActions(part.actions)} state={actionState(state)}
          partId={part.id} messageId={messageId} onAction={props.onAction} />}
    </div>
  </FocusBoundary>;
}
