import { useMemo, useState, type ReactNode } from "react";
import { chatStartView, chatWelcome, type AiChatController, type AiChatLocale, type AiChatLayout, type AiChatStartTask } from "@quirekit/ai-chat/session";
import { QuireButton, QuireIcon, QuireSegmented, QuireTypography, useQuireKitLocale } from "@quirekit/ui-react";

/** @param props - Optional standalone draft handler and language. @returns Greeting with editable suggestions when attached to a draft. */
export function AiChatWelcome({ onDraft, locale }: { onDraft?: (text: string) => void; locale?: AiChatLocale }) {
  const inherited = useQuireKitLocale();
  const page = chatWelcome(locale ?? (inherited.startsWith("en") ? "en" : "zh-CN"));
  return <div className="qk-ai-welcome">
    <QuireTypography as="h2" className="qk-ai-welcome__title" variant="sectionTitle">{page.title}</QuireTypography>
    {onDraft && <>
      <QuireTypography variant="body" className="qk-ai-welcome__intro">{page.intro}</QuireTypography>
      <div className="qk-ai-welcome__prompts" role="group" aria-label={page.label}>
        {page.tasks?.map(task => <QuireButton key={task.id} className="qk-ai-welcome__prompt" variant="ghost" size="md" block
          leading={<QuireIcon className="qk-ai-welcome__cue" name="cornerDownRight"/>} onClick={() => onDraft(task.prompt)}>{task.label}</QuireButton>)}
      </div>
    </>}
  </div>;
}

/** @param props - Session and language. @returns Host tasks and grouped templates; choosing one only fills the draft. */
export function DocumentStart({ controller, locale, place, layout, children }: {
  controller: AiChatController; locale: AiChatLocale; layout: AiChatLayout; children: ReactNode;
  place: (task: Pick<AiChatStartTask, "prompt" | "skill">) => void;
}) {
  const [selected, choose] = useState<string | null>(null);
  const configured = controller.options.startPage;
  const content = useMemo(() => typeof configured === "function" ? configured(locale) : configured, [configured, locale]);
  const page = useMemo(() => chatStartView(content, locale, selected), [content, locale, selected]);
  return <div className="qk-ai-start" data-layout={layout}>
    <QuireTypography as="h2" variant={layout === "side" ? "sectionTitle" : "pageTitle"} className="qk-ai-start__title">{page.title}</QuireTypography>
    {children}
    {!!page.tasks?.length && <div className="qk-ai-start__tasks" role="group" aria-label={page.common}>
      {page.tasks.map(task => <QuireButton key={task.id} className="qk-ai-start__task" size="sm" variant="soft" data-ai-start-task={task.id}
        leading={task.icon && <QuireIcon name={task.icon} size={16}/>} onClick={() => place(task)}>{task.label}</QuireButton>)}
    </div>}
    {!!page.shown.length && <section className="qk-ai-start__templates" aria-label={page.label}>
      <div className="qk-ai-start__templates-head">
        <QuireTypography as="h3" variant="control" className="qk-ai-start__templates-title">{page.label}</QuireTypography>
        {page.groups.length > 1 && <QuireSegmented value={page.group} size="sm" items={page.groups}
          label={page.grouping} onValueChange={value => choose(value ?? null)}/>}
      </div>
      <div className="qk-ai-start__grid">
        {page.shown.map(item =>
          <QuireButton layout="content" key={item.id} type="button" className="qk-ai-start__template" data-ai-start-template={item.id}
            title={item.description} onClick={() => place(item)}>
            <span className="qk-ai-start__preview" style={{aspectRatio:item.ratio}}>
              {item.image && <img src={item.image} alt="" loading="lazy" decoding="async"/>}
            </span>
            <span className="qk-ai-start__name">{item.label}</span>
            {item.description && layout !== "side" && <span className="qk-ai-start__description">{item.description}</span>}
          </QuireButton>)}
      </div>
    </section>}
  </div>;
}
