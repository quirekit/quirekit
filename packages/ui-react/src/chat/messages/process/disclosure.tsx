import { useLocaleContext } from "@ark-ui/react/locale";
import { chatStateIcon } from "@quirekit/ui/shared";
import { QuireShimmer } from "../../../display";
import { QuireCollapsible } from "../../../navigation";
import { useQuireKitMessages } from "../../../providers/context";
import { QuireIcon } from "../../../providers/icon";
import { cx } from "../../../shared/classes";
import { FocusBoundary } from "../shared/focus";
import type { DisclosureProps, QuireChatProcessProps } from "./types";

/** @param props - Effective process identity, state and regions. @returns A labelled, collapsible step with persistent actions. */
export function Disclosure({ processId, title, state = "complete", stateLabel, icon, summary, meta, steps, actions,
  open, defaultOpen = false, onOpenChange, children, className, ...rest }: DisclosureProps) {
  const { dir } = useLocaleContext();
  const text = useQuireKitMessages("chat");
  const settled = state === "complete" || state === "succeeded";
  const active = ["queued", "running", "streaming", "pending"].includes(state);
  const status = stateLabel ?? text.status[state];
  const symbol = !settled && !active ? chatStateIcon(state) : icon;
  return <FocusBoundary {...rest} className={cx("qk-chat-process", className)} dir={dir}
    data-process-id={processId} data-state={state} tabIndex={-1}>
    <QuireCollapsible key={processId} title={title} variant="plain" triggerVariant="text" indicatorPlacement="inline"
      {...(open !== undefined && { open })} defaultOpen={defaultOpen} onOpenChange={next => onOpenChange?.(next)}
      trigger={<span className="qk-chat-process__summary" data-state={state}>
        {symbol && <QuireIcon name={symbol} size={16} />}
        <span className="qk-chat-process__title" title={title} dir="auto">{title}</span>
        {summary && <span className="qk-chat-process__preview" title={summary} dir="auto">{summary}</span>}
        {active ? <QuireShimmer className="qk-chat-process__state" text={status} title={status} dir="auto" />
          : !settled || status !== text.status[state]
            ? <span className="qk-chat-process__state" title={status} dir="auto">{status}</span>
            : <span className="sr-only">{status}</span>}
        {meta && <span className="qk-chat-process__meta" title={meta} dir="auto">{meta}</span>}
      </span>}>
      <div className={"qk-chat-process__details qk-chat-process__details--" + (steps ? "steps" : "detail")}>{children}</div>
    </QuireCollapsible>
    {actions != null && <div className="qk-chat-process__attention">{actions}</div>}
  </FocusBoundary>;
}

/** @param props - Process summary and ordered children. @returns The grouped process presentation. */
export function QuireChatProcess(props: QuireChatProcessProps) {
  return <Disclosure {...props} steps />;
}
