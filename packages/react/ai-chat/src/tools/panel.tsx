import { Fragment, useMemo } from "react";
import { conversationUsageRows, chatTools } from "@quirekit/ai-chat/session";
import { QuireDialogRoot, QuireDialogContent, QuireTypography } from "@quirekit/ui-react";
import { useMenuTaskReady } from "@quirekit/editor-ui-react";
import { ContextPanel } from "./context";
import { Preferences } from "./preferences";
import { Files } from "./files";
import type { ChatToolProps } from "./types";

/** @param props - Current conversation's terminal requests and host rate table. @returns The open usage panel. */
function Usage({ state, controller, locale, close, compact }: ChatToolProps) {
  const { messages, models } = state;
  const groups = useMemo(() => conversationUsageRows({messages,models},controller.options.modelPrices,locale), [messages,models,controller,locale]);
  return <QuireDialogContent title={chatTools(locale).library[1].label} width={460} height="auto">
    <div className="qk-ai-chat__library">
      <ContextPanel controller={controller} state={state} locale={locale} compact={() => { close(); compact(); }}/>
      {!groups.length && <QuireTypography as="div" variant="helper">
        {locale === "zh-CN" ? "这个对话还没有模型用量。" : "No model usage in this conversation yet."}
      </QuireTypography>}
      {groups.map(group => <section key={group.id} className="qk-ai-usage qk-ai-chat__library-group" aria-label={group.name}>
        <div className="qk-ai-usage__row"><strong>{group.name}</strong><span>{group.count}</span></div>
        <dl className="qk-ai-usage__totals">{group.rows.map(([label,value]) => <Fragment key={label}><dt>{label}</dt><dd>{value}</dd></Fragment>)}</dl>
        {group.report && <div>{group.report}</div>}
      </section>)}
    </div>
  </QuireDialogContent>;
}

/** @param props - Current tool and its scoped host actions. @returns One dialog after menu dismissal returns focus. */
export default function ChatToolPanel(props: ChatToolProps) {
  const ready = useMenuTaskReady();
  if (!ready) return null;
  return <QuireDialogRoot open onOpenChange={visible => {if (!visible) props.close();}}>
    {props.dialog === "preferences" ? <Preferences {...props}/>
      : props.dialog === "usage" ? <Usage {...props}/>
      : <Files {...props}/>}
  </QuireDialogRoot>;
}
