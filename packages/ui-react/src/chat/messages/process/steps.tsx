import { actionState, isChatPlainText, localActions } from "@quirekit/ui/shared";
import { QuireCodeBlock } from "../../../content/code/block";
import { useQuireKitMessages } from "../../../providers/context";
import { QuireIcon } from "../../../providers/icon";
import { QuireChatMessageActions } from "../actions/group";
import { Disclosure } from "./disclosure";
import type { QuireChatReasoningProps, QuireChatToolProps } from "./types";

/** @param props - Summary and detailed reasoning supplied by the host. @returns An independently expandable reasoning step. */
export function QuireChatReasoning({ part, messageId, children, onAction, ...rest }: QuireChatReasoningProps) {
  const text = useQuireKitMessages("chat");
  const identity = JSON.stringify([messageId, part.id]);
  const state = part.state ?? "complete";
  return <Disclosure {...rest} processId={identity} title={part.title ?? text.reasoning.title} state={state}
    {...(part.summary !== undefined && { summary: part.summary })} {...(part.meta !== undefined && { meta: part.meta })}
    actions={part.actions?.length ? <QuireChatMessageActions key={identity} actions={localActions(part.actions)}
      state={state} partId={part.id} messageId={messageId} onAction={onAction} /> : null}>
    {typeof children === "function" ? children({ part }) : children ?? <div className="qk-chat-part__text" dir="auto">{part.text}</div>}
  </Disclosure>;
}

/** @param props - Tool invocation, progress and output. @returns A disclosure with always-accessible errors and retry commands. */
export function QuireChatTool({ part, messageId, onAction, renderInput, renderOutput, ...rest }: QuireChatToolProps) {
  const text = useQuireKitMessages("chat");
  const identity = JSON.stringify([messageId, part.id]);
  return <Disclosure {...rest} processId={identity} title={part.title} icon={part.icon ?? "terminal"} state={part.state}
    stateLabel={part.stateLabel ?? text.status[part.state]} {...(part.summary !== undefined && { summary: part.summary })}
    {...(part.meta !== undefined && { meta: part.meta })} actions={part.error || part.actions?.length ? <>
      {part.error && <div className="qk-chat-part__error"><QuireIcon name="circleX" size={16} /><span dir="auto">{part.error}</span></div>}
      {!!part.actions?.length && <QuireChatMessageActions key={identity} actions={localActions(part.actions)}
        state={actionState(part.state)} partId={part.id} messageId={messageId} onAction={onAction} />}
    </> : null}>
    {renderInput ? renderInput({ part }) : part.input !== undefined && <QuireCodeBlock code={part.input} header={false}
      ariaLabel={text.tool.input} language={part.inputLanguage ?? "text"} wrap={isChatPlainText(part.inputLanguage)} density="compact" dir="ltr" />}
    {renderOutput ? renderOutput({ part }) : part.output !== undefined && <QuireCodeBlock code={part.output} header={false}
      ariaLabel={text.tool.output} language={part.outputLanguage ?? "text"} wrap={isChatPlainText(part.outputLanguage)}
      copy={!part.outputTruncated} density="compact" dir="ltr" />}
    {part.outputTruncated && <p className="qk-chat-part__hint">{part.outputTruncated}</p>}
    {part.input === undefined && part.output === undefined && !part.error && !renderInput && !renderOutput &&
      <p className="qk-chat-part__hint">{text.tool.empty}</p>}
  </Disclosure>;
}
