import { useEffect, useMemo, useRef, useState } from "react";
import { chatProcessView, followChatText, type AiChatLocale, type AiChatProcessSequence } from "@quirekit/ai-chat/session";
import { QuireChatMessagePart, QuireCollapsible, QuireShimmer } from "@quirekit/ui-react";
import { useElapsed } from "./elapsed";

/** @param props - Public text streamed by the responder. @returns Latest lines, following until the reader scrolls up. */
function StreamingText({ text, locale }: { text: string; locale: AiChatLocale }) {
  const area = useRef<HTMLDivElement>(null), content = useRef<HTMLDivElement>(null);
  const [scrollable, set] = useState(false);
  useEffect(() => {
    if (area.current && content.current) return followChatText(area.current, content.current, set);
  }, []);
  return <div ref={area} className="qk-ai-chat__live-reasoning qk-scrollbars" tabIndex={scrollable ? 0 : undefined}
    role={scrollable ? "region" : undefined} aria-label={scrollable ? locale === "zh-CN" ? "当前思考" : "Current reasoning" : undefined}>
    <div ref={content} dir="auto">{text}</div>
  </div>;
}

/** @param props - Steps from one answer, and whether they show while the reader has not chosen. @returns One disclosure with failures always visible beside it. */
export function ProcessSteps({ sequence, locale, unfolded = false }: { sequence: AiChatProcessSequence; locale: AiChatLocale; unfolded?: boolean | undefined }) {
  const view = useMemo(() => chatProcessView(sequence, locale), [sequence, locale]);
  const time = useElapsed(view.work, locale);
  const [chosen, show] = useState<boolean>();
  const open = chosen ?? unfolded;
  const [expanded, set] = useState(() => new Set<string>());
  const previous = useRef<string | undefined>(undefined);
  // Preserve other choices while following a new stream. A manual collapse survives its later tokens.
  useEffect(() => {
    const old = previous.current;
    previous.current = view.live;
    if (!old && !view.live) return;
    set(current => {
      const next = new Set(current);
      if (old) next.delete(old);
      if (view.live) next.add(view.live);
      return next;
    });
  }, [view.live]);
  return <div className="qk-ai-chat__steps">
    {view.routine.length > 0 && <QuireCollapsible open={open} onOpenChange={show} className="qk-ai-work" title={view.title}
      variant="plain" triggerVariant="text" indicatorPlacement="inline" lazyMount
      trigger={<span className="qk-ai-work__line" data-active={!!view.active || undefined} data-ai-process="">
        {view.active ? <QuireShimmer className="qk-ai-work__text" text={view.title}/> : <span className="qk-ai-work__text">{view.title}</span>}
        {time && <span className="qk-ai-work__time">{time}</span>}
      </span>}>
      <div className="qk-ai-work__steps">
        {view.routine.map(({ part }) => <QuireChatMessagePart key={part.id} part={part} messageId={sequence.messageId}
          open={part.kind === "reasoning" ? expanded.has(part.id) : undefined}
          onOpenChange={part.kind === "reasoning" ? value => set(current => {
            const next = new Set(current);
            if (value) next.add(part.id);
            else next.delete(part.id);
            return next;
          }) : undefined}
          renderReasoning={part.kind === "reasoning" && part.state === "streaming"
            ? ({ part: live }) => expanded.has(live.id) ? <StreamingText text={live.text} locale={locale}/> : null : undefined}/>)}
      </div>
    </QuireCollapsible>}
    {view.attention.map(({ part }) => <QuireChatMessagePart key={part.id} part={part} messageId={sequence.messageId}/>)}
  </div>;
}
