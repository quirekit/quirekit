import { chatQueueLabels, type AiChatLocale, type AiChatQueuedRequest } from "@quirekit/ai-chat/session";
import { QuireButton, QuireIcon, QuireIconButton, QuireTypography } from "@quirekit/ui-react";
import { SelectionQuote } from "./selection";

/** @param props - Pending requests and the explicit actions allowed on each one. @returns Editable follow-ups in execution order. */
export function RequestQueue({ requests, paused, locale, withdraw, resume }: {
  requests: readonly AiChatQueuedRequest[]; paused: boolean; locale: AiChatLocale;
  withdraw: (item: AiChatQueuedRequest, edit: boolean) => void; resume: () => void;
}) {
  const text = chatQueueLabels(requests.length, paused, locale);
  return <section className="qk-ai-chat__queue" aria-label={text.label}>
    <div className="qk-ai-chat__queue-heading">
      <QuireTypography as="span" variant="helper" className="qk-ai-chat__queue-label" aria-live="polite" aria-atomic="true">
        <QuireIcon name={text.icon} size={16}/>{text.status}
      </QuireTypography>
      {paused && <QuireButton color="primary" size="xs" variant="text" onClick={resume}>{text.resume}</QuireButton>}
    </div>
    <ol className="qk-ai-chat__queue-list">{requests.map(item => <li key={item.id} className="qk-ai-chat__queue-item">
      <div className="qk-ai-chat__queue-content">
        {item.selectionQuote !== undefined && <SelectionQuote excerpt={item.selectionQuote}/>}
        <QuireTypography as="span" variant="helper" className="qk-ai-chat__queue-prompt" dir="auto" title={item.prompt}>
          {item.prompt}
        </QuireTypography>
        {!!item.attachments?.length && <QuireTypography variant="helper">{item.attachments.map(file => file.name).join(" · ")}</QuireTypography>}
      </div>
      <QuireIconButton size="xs" variant="text" label={text.edit + item.prompt} onClick={() => withdraw(item, true)}>
        <QuireIcon name="undo" size={16}/>
      </QuireIconButton>
      <QuireIconButton size="xs" variant="text" label={text.remove + item.prompt} onClick={() => withdraw(item, false)}>
        <QuireIcon name="close" size={16}/>
      </QuireIconButton>
    </li>)}</ol>
  </section>;
}
