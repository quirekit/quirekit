import { lazy, Suspense, useMemo, useState } from "react";
import { chatMarkdownStatus, chatSourceGroups, locateChatReference, type AiChatLocale, type AiChatReference,
  type AiChatReferences, type ChatSourceLog } from "@quirekit/ai-chat/session";
import { QuireTypography, QuireIcon, QuireButton, QuireSpace, QuireChatProcess } from "@quirekit/ui-react";
import type { useChatTools } from "../tools/workspace";

const Answer = lazy(() => import("./markdown"));

/** @param props - Message text in one conversation. @returns A plain user prompt or the answer's streaming reader. */
export function TurnText({conversation, locale, part}: {
  conversation:string; locale:AiChatLocale;
  part:{ id:string; text:string; format?:"plain" | "markdown"; state?:Parameters<typeof chatMarkdownStatus>[0] };
}) {
  const plain = <QuireTypography className="qk-ai-chat__user-text" variant="body">{part.text}</QuireTypography>;
  return part.format === "markdown" ? <Suspense fallback={plain}>
    <Answer identity={conversation + ":" + part.id} content={part.text} locale={locale} status={chatMarkdownStatus(part.state)}/>
  </Suspense> : plain;
}

/** @param props - Instruction added while an answer was in progress. @returns The in-flow note. */
export function SteerNote({locale,text}:{ locale:AiChatLocale; text:string }) {
  const zh = locale === "zh-CN";
  return <div className="qk-ai-steer-note" role="note" aria-label={zh ? "你的补充" : "Your addition"}>
    <QuireIcon className="qk-ai-steer-note__icon" name="cornerDownRight" size={16}/>
    <span className="qk-ai-steer-note__label">{zh ? "你补充" : "You added"}</span>
    <span className="qk-ai-steer-note__text" dir="auto">{text}</span>
  </div>;
}

/** @param props - Opaque references stored with this turn and its document authority. @returns Buttons revealing only those exact references. */
export function References({locale,items,source,located}: {
  locale:AiChatLocale; items:readonly AiChatReference[]; source:AiChatReferences | undefined; located:() => void;
}) {
  const [failed, report] = useState(false);
  return <>
    <QuireSpace gap="inlineTight" block>
      {items.map(item => <QuireButton key={item.key} title={item.label} size="xs" variant="soft" data-ai-reference
        disabled={!source} leading={<QuireIcon name="link" size={12}/>} onClick={() => {
          const found = locateChatReference(source,item.key);
          report(!found);
          if (found) located();
        }}><span className="qk-ai-chat__reference">{item.label}</span></QuireButton>)}
    </QuireSpace>
    {failed && <QuireTypography role="status" variant="helper">
      {locale === "zh-CN" ? "找不到原位置，请重新引用。" : "Location unavailable. Pick it again."}
    </QuireTypography>}
  </>;
}

/** @param props - Verified reads and the same scoped file preview as the composer. @returns Coverage and exact section links per file. */
export function Sources({locale,log,tools}:{locale:AiChatLocale; log:ChatSourceLog; tools:ReturnType<typeof useChatTools>}) {
  const view = useMemo(() => chatSourceGroups(log,locale), [log,locale]);
  return <QuireChatProcess processId={log.messageId+"-reads"} icon="fileText" title={view.title} defaultOpen={view.open} meta={String(view.groups.length)}>
    {view.groups.map(group => <div key={group.id}>
      <QuireTypography as="div" variant="helper">{group.name} {group.coverage}</QuireTypography>
      {group.missing && <div>{group.missing}</div>}
      {group.links.map(({row,label},index) => <QuireButton key={index} variant="text" size="sm"
        onClick={() => tools.preview(row.fileId,row.part,row.from,row.kind === "picture")}>{label}</QuireButton>)}
      {group.resume && <QuireButton variant="soft" size="sm"
        onClick={() => tools.onAction({actionId:"resume",messageId:log.messageId},group.resume)}>{view.action}</QuireButton>}
    </div>)}
  </QuireChatProcess>;
}
