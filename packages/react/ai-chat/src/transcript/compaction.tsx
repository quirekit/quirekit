import { lazy, Suspense, useMemo, useState } from "react";
import { chatCompactionView, readableSummary, type AiChatCompaction, type AiChatLocale } from "@quirekit/ai-chat/session";
import { QuireButton, QuireCollapsible, QuireIcon, QuireShimmer } from "@quirekit/ui-react";
import { useElapsed } from "./elapsed";

const Markdown = lazy(() => import("./markdown"));

/** @param props - Stored marker and available session actions. @returns Context summary, original prompts and plan when expanded. */
export function CompactionMarker({ compaction, locale, stoppable, retryable, stop, retry }: {
  compaction: AiChatCompaction | undefined; locale: AiChatLocale; stoppable: boolean; retryable: boolean;
  stop: () => void; retry: () => void;
}) {
  const [open, show] = useState(false), [all, list] = useState(false);
  const time = useElapsed({ running: compaction?.status === "running", startedAt: compaction?.startedAt, endedAt: compaction?.endedAt }, locale);
  const view = useMemo(() => chatCompactionView(compaction, locale, time, all), [compaction, locale, time, all]);
  const text = compaction?.summary;
  const summary = useMemo(() => open && text ? readableSummary(text, locale) : undefined, [open, text, locale]);
  const { status, title, sizes } = view;
  return <section className="qk-ai-fold" data-status={status} aria-label={title}>
    <span className="qk-ai-fold__sheets" aria-hidden="true"><i/><i/><i/><i/><i/></span>
    {status === "completed" && compaction?.summary ? <QuireCollapsible open={open} onOpenChange={show} title={title}
      variant="plain" triggerVariant="text" indicatorPlacement="inline" lazyMount
      trigger={<span className="qk-ai-work__line"><span className="qk-ai-work__text">{title}</span>{sizes && <span className="qk-ai-work__time">{sizes}</span>}</span>}>
      <div className="qk-ai-fold__body">
        <p className="qk-ai-fold__note">{view.note}</p>
        {view.requests.length > 0 && <>
          <h4>{view.requestsTitle}<span>{view.count}</span></h4>
          {view.requests.map((request, index) => <p key={index} className="qk-ai-fold__request" dir="auto">{request}</p>)}
          {view.more && <QuireButton size="xs" variant="text" onClick={() => list(true)}>{view.more}</QuireButton>}
        </>}
        {!!view.plan?.length && <>
          <h4>{view.planTitle}<span>{view.planCount}</span></h4>
          <ul className="qk-ai-fold__plan">
            {view.plan.map((step, index) => <li key={index} data-done={step.done || undefined} data-next={step.next || undefined}>
              {step.done ? <QuireIcon name="check" size={16} label={view.done}/> : <i aria-hidden="true"/>}<span dir="auto">{step.label}</span>
            </li>)}
          </ul>
        </>}
        <h4>{view.summary}</h4>
        {summary !== undefined && <Suspense fallback={summary}>
          <Markdown summary content={summary} identity={compaction.id} locale={locale} status="complete"/>
        </Suspense>}
      </div>
    </QuireCollapsible> : <div className="qk-ai-fold__line">
      <span className="qk-ai-work__line" role="status">
        {status === "running" ? <QuireShimmer className="qk-ai-work__text" text={title}/> : <span className="qk-ai-fold__outcome">{title}</span>}
      </span>
      {view.duration && <span className="qk-ai-work__time">{view.duration}</span>}
      {status === "running" && stoppable && <QuireButton className="qk-ai-fold__action" size="xs" variant="soft" onClick={stop}>{view.stop}</QuireButton>}
      {status === "failed" && retryable && <QuireButton className="qk-ai-fold__action" size="xs" variant="soft" onClick={retry}>{view.retry}</QuireButton>}
    </div>}
  </section>;
}
