import { Fragment, useMemo, useState } from "react";
import { chatTaskDetails, chatTaskHeader, type AiChatLocale, type AiChatExecutionTraceEntry, type AiChatWorkspaceOptions } from "@quirekit/ai-chat/session";
import { QuireChatProcess } from "@quirekit/ui-react";

/** @param props - Settled task, language and how the host's own tools read. @returns Task usage, aggregating counters only when open. */
export function TaskUsage({ task, locale, tools }: { task: AiChatExecutionTraceEntry; locale: AiChatLocale; tools?: AiChatWorkspaceOptions["tools"] }) {
  const [open, show] = useState(false);
  const header = chatTaskHeader(task, locale);
  const details = useMemo(() => open ? chatTaskDetails(task, locale, tools) : undefined, [open, task, locale, tools]);
  return <QuireChatProcess open={open} onOpenChange={show} processId={task.id + "-usage"} state={task.status} title={header.title} meta={header.meta}>
    {details && <div className="qk-ai-usage">
      {details.report && <div>{details.report}</div>}
      {details.totals.length > 0 && <dl className="qk-ai-usage__totals">
        {details.totals.map(([label, value]) => <Fragment key={label}><dt>{label}</dt><dd>{value}</dd></Fragment>)}
      </dl>}
      <div>{details.summary}</div>
      <ol aria-label={details.label}>
        {details.rows.map(row => <li key={row.title}>
          <div className="qk-ai-usage__row"><span>{row.title}</span><span>{row.duration}</span></div>
          {row.counts ? <div className="qk-ai-usage__counts">
            {row.counts.map(value => <span key={value}>{value}</span>)}
          </div> : <div>{details.unavailable}</div>}
        </li>)}
      </ol>
      <div>{details.note}</div>
    </div>}
  </QuireChatProcess>;
}
