import { useState } from "react";
import { conversationLabels, reserveConversationEscape } from "@quirekit/ai-chat/session";
import { QuireButton, QuireIcon, QuirePopoverContent, QuirePopoverRoot, QuirePopoverTrigger } from "@quirekit/ui-react";
import { ConversationDirectory } from "./directory";
import type { ConversationDirectoryProps } from "./types";

/** @param props - Active document and layout. @returns The persistent history beside a wide conversation. */
export function ConversationSidebar(props: ConversationDirectoryProps) {
  const text = conversationLabels(props.locale);
  return <nav className="qk-ai-chat__sidebar" aria-label={text.nav} data-ai-conversation-sidebar>
    <QuireButton className="qk-ai-chat__sidebar-new" size="sm" variant="soft" block disabled={props.pending}
      leading={<QuireIcon name="plus" size={16}/>} onClick={() => void props.controller.reset()}>{text.fresh}</QuireButton>
    <ConversationDirectory {...props}/>
  </nav>;
}

/** @param props - Active list and resolved phone or desktop title. @returns The compact history trigger and directory. */
export function ConversationSwitcher({ title, label, ...props }: ConversationDirectoryProps & {title:string; label:string}) {
  const [open, show] = useState(false);
  return <QuirePopoverRoot open={open} onOpenChange={show} placement="bottom-start" onEscapeKeyDown={reserveConversationEscape}>
    <QuirePopoverTrigger asChild>
      <QuireButton className="qk-ai-chat__conversation-trigger" size="sm" variant="ghost" disabled={props.pending}
        aria-label={label} data-ai-conversation-trigger trailing={<QuireIcon name="chevronDown" size={12}/>}>
        <span className="qk-ai-chat__conversation-title">{title}</span>
      </QuireButton>
    </QuirePopoverTrigger>
    <QuirePopoverContent width="min(300px, calc(100vw - 24px))" showArrow={false} border="subtle" padding="none" data-ai-conversation-list>
      {open && <ConversationDirectory {...props} dismiss={() => show(false)}/>}
    </QuirePopoverContent>
  </QuirePopoverRoot>;
}
