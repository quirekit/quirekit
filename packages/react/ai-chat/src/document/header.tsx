import type { ReactNode } from "react";
import type { ChatDialog } from "../tools/types";
import { ConversationSwitcher } from "../conversations/navigation";
import { chatHeaderActions, chatTools, chatLayoutChoices, conversationLabels, type conversationPresentation, type AiChatController, type AiChatLocale, type AiChatLayout, type AiChatSnapshot } from "@quirekit/ai-chat/session";
import { QuireMenu, QuireMenuSeparator, QuireMenuItem, QuireMenuRadioGroup, QuireMenuRadioItem, QuireMenuSubmenu, QuireIcon, QuireIconButton, QuireSpace, QuireTypography, defaultTheme, useQuireKitTheme } from "@quirekit/ui-react";

/** @param props - Conversation controls and host dismissal. @returns The document's assistant title bar. */
export function DocumentHeader({ controller, state, locale, phone, onClose, open, directory, layouts = [], onLayoutChange, avatar }: {
  avatar?: ReactNode;
  open: (dialog: ChatDialog) => void; directory: ReturnType<typeof conversationPresentation>; layouts?: readonly AiChatLayout[] | undefined; onLayoutChange?: ((value: AiChatLayout) => void) | undefined;
  controller: AiChatController; state: AiChatSnapshot; locale: AiChatLocale; phone: boolean; onClose?: (() => void) | undefined;
}) {
  const en = locale === "en", theme = useQuireKitTheme() ?? defaultTheme;
  const fresh = conversationLabels(locale).fresh;
  const {more:label, position, settings, preferences, library} = chatTools(locale);
  const actions = chatHeaderActions(controller.options);
  const { icons, names } = chatLayoutChoices(locale);
  const { layout, title, listed, switchLabel } = directory;
  const options = controller.options;
  return <header className="qk-ai-chat__header">
    <QuireSpace className="qk-ai-chat__bar" block justify="between" gap={phone ? 0 : "inline"} wrap={false}>
      {phone && onClose && <QuireIconButton className="qk-ai-chat__back" variant="text" size="xl"
        label={en ? "Back to document" : "返回文档"} onClick={onClose}><QuireIcon name="chevronLeft" size={20}/></QuireIconButton>}
      {avatar && !phone && <span className="qk-ai-chat__avatar">{avatar}</span>}
      {listed ? <QuireTypography as="h2" variant="control" className="qk-ai-chat__heading">{title}</QuireTypography>
        : state.conversations ? <ConversationSwitcher items={state.conversations} current={state.conversationId} pending={state.pending}
          controller={controller} locale={locale} title={title} label={switchLabel}/>
        : <div className="qk-ai-chat__identity">
          <QuireIcon name="bot" size={20}/>
          <QuireTypography as="span" variant="control">{options.title ?? "Quire AI"}</QuireTypography>
        </div>}
      <QuireSpace className="qk-ai-chat__header-actions" gap={0} wrap={false}>
        {actions.pinned.map(action => <QuireIconButton key={action.id} title={action.labelForLocale?.(locale) ?? action.label} label={action.labelForLocale?.(locale) ?? action.label} size="sm" variant="ghost"
          onClick={() => action.run({ theme, locale })}><QuireIcon name={action.icon} size={16}/></QuireIconButton>)}
        {!listed && <QuireIconButton label={fresh} title={fresh} size="sm" variant="ghost" onClick={() => controller.reset()}><QuireIcon name="plus" size={16}/></QuireIconButton>}
        <QuireMenu ariaLabel={label} placement="bottom-end" minWidth="200px"
          trigger={<QuireIconButton label={label} title={label} variant="ghost" size="sm" data-ai-more-trigger><QuireIcon name="moreHorizontal" size={16}/></QuireIconButton>}>
          {library.map(item => <QuireMenuItem key={item.value} value={item.value} leading={<QuireIcon name={item.icon} size={16}/>}
            onSelect={() => open(item.value)}>{item.label}</QuireMenuItem>)}
          <QuireMenuSeparator/>
          {actions.menu.map(action => <QuireMenuItem key={action.id} value={"action:" + action.id} leading={<QuireIcon name={action.icon} size={16}/>}
            onSelect={() => action.run({theme,locale})}>{action.labelForLocale?.(locale) ?? action.label}</QuireMenuItem>)}
          <QuireMenuItem value="preferences" leading={<QuireIcon name={preferences.icon} size={16}/>}
            onSelect={() => open("preferences")}>{preferences.label}</QuireMenuItem>
          {options.providerSettings && <QuireMenuItem value="settings" leading={<QuireIcon name={settings.icon} size={16}/>}
            onSelect={() => options.providerSettings?.open({theme, locale})}>{settings.label}</QuireMenuItem>}
          {layouts.length > 1 && <QuireMenuSeparator/>}
          {layouts.length > 1 && <QuireMenuSubmenu width="240px" triggerClass="qk-ai-chat__layout-trigger" trigger={position} leading={<QuireIcon name={icons[layout]} size={16}/>}>
            <QuireMenuRadioGroup value={layout} label={position} onValueChange={value => {
              const item = layouts.find(candidate => candidate === value);
              if (item && layout !== item) onLayoutChange?.(item);
            }}>
              {layouts.map(item => <QuireMenuRadioItem key={item} value={item} closeOnSelect description={names[item][1]} data-ai-layout={item}
                leading={<QuireIcon name={icons[item]} size={16}/>}>{names[item][0]}</QuireMenuRadioItem>)}
            </QuireMenuRadioGroup>
          </QuireMenuSubmenu>}
        </QuireMenu>
        {!phone && onClose && <QuireIconButton inline className="qk-panel-close" label={en ? "Close" : "关闭"} title={en ? "Close" : "关闭"} onClick={onClose}><QuireIcon name="close" size={16}/></QuireIconButton>}
      </QuireSpace>
    </QuireSpace>
  </header>;
}
