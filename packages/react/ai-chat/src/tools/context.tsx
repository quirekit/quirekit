import { useState } from "react";
import { chatContextStatus, contextDisplay, selectChatContextLimit } from "@quirekit/ai-chat/session";
import { QuireButton, QuirePopoverRoot, QuirePopoverTrigger, QuirePopoverContent, QuireProgress,
  QuireSelect, QuireTypography } from "@quirekit/ui-react";
import type { ChatToolScope } from "./types";

/** @param props - Active model and conversation counters. @returns Context window controls used by both the meter and dialog. */
export function ContextPanel({controller,state,locale,compact,popover}:{compact:()=>void; popover?:boolean} & ChatToolScope) {
  const zh = locale === "zh-CN";
  const display = contextDisplay(state,controller.options,locale);
  const { bar, boundary, limit, amount } = display;
  const label = zh ? "可用上下文" : "Usable context";
  return <div className={popover ? "qk-ai-context qk-ai-context--popover" : "qk-ai-context"}>
    <div className="qk-ai-context__head"><strong>{zh ? "上下文" : "Context"}</strong><span>{amount}</span></div>
    {bar && <div className="qk-ai-context__bar" role="img" aria-label={bar.label}>
      <i style={{inlineSize:bar.value}}/>{bar.marker && <b style={{insetInlineStart:bar.marker}}/>}
    </div>}
    {boundary && <p className="qk-ai-context__boundary">{boundary}</p>}
    <div className="qk-ai-context__row">
      <span>{label}</span>
      {limit.choices.length > 1 ? <QuireSelect size="xs" width="168px" label={label} disabled={state.pending}
        items={limit.choices} value={limit.value} onValueChange={value => selectChatContextLimit(controller,value)}/>
        : <span>{limit.choices[0]?.label}</span>}
    </div>
    {limit.choices.length > 1 && <p className="qk-ai-context__help">
      {zh ? "调大能保留更多原文，每次请求的费用也会增加。" : "A larger size keeps more of the original conversation and costs more per request."}
    </p>}
    {display.canCompact && <div className="qk-ai-context__row">
      <span className="qk-ai-context__help">{zh ? "输入 /compact 加说明，可指定要保留的重点" : "Type /compact with a note to say what to keep"}</span>
      <QuireButton size="xs" variant="soft" disabled={!display.compactable} data-ai-compact onClick={compact}>{zh ? "立即压缩" : "Compact now"}</QuireButton>
    </div>}
  </div>;
}

/** @param props - Latest measured usage and optional notice. @returns Meter and current thinking level below the draft. */
export function ChatStatus({notice,compact,...scope}:{notice?:string|undefined; compact:()=>void} & ChatToolScope) {
  const [open,show] = useState(false);
  const status = chatContextStatus(scope.state,scope.locale);
  if (notice) return <div className="qk-ai-chat__status" role="status" data-ai-chat-status><QuireTypography as="span" variant="helper">{notice}</QuireTypography></div>;
  if (!status.thinking && status.share === undefined) return null;
  return <div className="qk-ai-chat__status" data-ai-chat-status>
    {status.thinking && <QuireTypography as="span" variant="helper">{status.thinking}</QuireTypography>}
    {status.share !== undefined && <QuirePopoverRoot open={open} onOpenChange={show} placement="top-end">
      <QuirePopoverTrigger asChild>
        <QuireButton className="qk-ai-chat__status-context" size="xs" variant="ghost"
          title={scope.locale === "zh-CN" ? "到 100% 时自动压缩较早的对话" : "Earlier messages are compacted automatically at 100%"} data-ai-context-trigger
          leading={<QuireProgress className="qk-ai-chat__status-meter" shape="circle" size="sm" circleSize={12} circleThickness={2}
            value={status.share} tone="primary" label={status.label} showValue={false} showLabel={false}/>}>{status.label}</QuireButton>
      </QuirePopoverTrigger>
      <QuirePopoverContent width="min(312px, calc(100vw - 24px))" showArrow={false} border="subtle" padding="none">
        {open && <ContextPanel popover {...scope} compact={() => {show(false);compact();}}/>}
      </QuirePopoverContent>
    </QuirePopoverRoot>}
  </div>;
}
