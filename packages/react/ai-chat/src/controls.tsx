import { useState } from "react";
import { QuireButton, QuireDialogContent, QuireDialogRoot, QuireIcon, QuireMenu, QuireMenuRadioGroup, QuireMenuRadioItem, useQuireKitLocale } from "@quirekit/ui-react";
import { chatAuthorizationIntent, chatAuthorizationChoices } from "@quirekit/ai-chat/session";
import type { AiChatAuthorizationSelectProps } from "./types";

/** @param props - Active document policy. @returns The mode menu and direct-write confirmation. */
export function AiChatAuthorizationSelect({ value, onChange, disabled = false, presentation }: AiChatAuthorizationSelectProps) {
  const en = useQuireKitLocale().startsWith("en");
  const [open, show] = useState(false), [confirming, confirm] = useState(false);
  const menu = chatAuthorizationChoices(en ? "en" : "zh-CN", presentation);
  const full = value === "full-access";
  return <div>
    <QuireMenu open={open} onOpenChange={show} ariaLabel={menu.label} placement="top-start" width="240px"
      trigger={<QuireButton data-mode={value} data-ai-authorization-trigger="true" size="xs" variant="ghost"
        color={full ? "warning" : "neutral"} disabled={disabled} aria-label={menu.label + ": " + menu.labels[value]} title={menu.labels[value]}
        leading={<QuireIcon name={full ? "lockOpen" : "lock"} size={12}/>} trailing={<QuireIcon name="chevronDown" size={12}/>}>
        <span className="qk-ai-chat__auth-label">{menu.labels[value]}</span>
      </QuireButton>}>
      <QuireMenuRadioGroup value={value} onValueChange={mode => {
        show(false);
        const intent = chatAuthorizationIntent(value, mode, disabled);
        if (intent === "confirm") confirm(true);
        else if (intent) onChange(intent);
      }}>
        {menu.options.map(item => <QuireMenuRadioItem key={item.value} value={item.value} description={item.description}
          closeOnSelect leading={<QuireIcon name={item.icon} size={16}/>}>{menu.labels[item.value]}</QuireMenuRadioItem>)}
      </QuireMenuRadioGroup>
    </QuireMenu>
    <QuireDialogRoot role="alertdialog" open={confirming} onOpenChange={confirm}>
      <QuireDialogContent title={menu.title} description={menu.description} size="mini" height="auto" showClose={false} footer={<>
        <QuireButton size="sm" variant="text" onClick={() => confirm(false)}>{en ? "Cancel" : "取消"}</QuireButton>
        <QuireButton size="sm" color="danger" variant="solid" disabled={disabled} onClick={() => {
          confirm(false); if (!disabled) onChange("full-access");
        }}>{en ? "Enable" : "启用"}</QuireButton>
      </>}/>
    </QuireDialogRoot>
  </div>;
}
