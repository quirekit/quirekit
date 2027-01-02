import { useRef, useState } from "react";
import { chatComposerView, attachMentions, chatInputCandidates,
  chatSubmission, compactChatCommand, queueChatDraft,
  type AiChatController, type AiChatLocale, type AiChatSnapshot } from "@quirekit/ai-chat/session";
import { QuireAttachments, QuireButton, QuireChatComposer, QuireChatRichInput,
  QuireIcon, QuireIconButton, QuireTypography, defaultTheme, useQuireKitTheme } from "@quirekit/ui-react";
import { useEditorTask } from "@quirekit/editor-ui-react";
import { AiChatModelSelect } from "./models";
import { AiChatAuthorizationSelect } from "../controls";
import { ChatStatus } from "../tools/context";
import type { useChatTools } from "../tools/workspace";
import { RequestQueue } from "./queue";
import { LiveSelection } from "./selection";

/** @param props - Draft and the associated model, files and command tokens. @returns Editor conversation input. */
export function DocumentComposer({ controller, state, locale, phone, prominent, tools }: {
  tools: ReturnType<typeof useChatTools>; controller: AiChatController; state: AiChatSnapshot; locale: AiChatLocale; phone: boolean; prominent: boolean;
}) {
  const { run, error } = useEditorTask(controller);
  const input = useRef<HTMLInputElement>(null);
  const [failed, report] = useState(false);
  const { files, composer, focus, tokens, update } = tools;
  const view = files.describe(locale);
  const { options } = controller;
  const en = locale === "en", theme = useQuireKitTheme() ?? defaultTheme;
  const labels = chatComposerView(options, state, locale, phone, prominent);
  const { attach, content, disconnected, generating, queue, steer, hint, placeholder, rows } = labels;

  /** @param interrupt - Offer text to the current run before queuing it. */
  async function enqueue(interrupt = false) {
    if (view.blocked || !content) return;
    const result = await queueChatDraft(controller, state, tokens, files.clear, interrupt);
    if (result === "stale") return;
    report(result === "failed");
    focus();
  }
  /** Send or run a local context compaction command. */
  async function send() {
    if (view.blocked || disconnected) return;
    const command = compactChatCommand(state.draft, !!options.responder.compact, !view.attachments.length && !tokens.length);
    if (command) return tools.compact(command.focus, command.draft);
    const result = controller.submit(chatSubmission(options, state, tokens));
    if (controller.getSnapshot().pending) files.clear();
    await result;
  }
  const connect = en ? "Connect an AI model" : "连接 AI 模型";
  const queueButton = <QuireButton size="xs" variant={steer && generating ? "ghost" : "soft"} disabled={!content || view.blocked}
    onClick={() => void run(() => enqueue())}>{labels.queueLabel}</QuireButton>;
  return <div className="qk-ai-chat__composer-region" data-prominent={prominent || undefined} data-queue-paused={!state.pending && !!state.queued.length || undefined}>
    {error && <div role="alert">{error}</div>}
    {controller.selectionReference && <LiveSelection source={controller.selectionReference} focus={focus}/>}
    <QuireChatComposer ref={composer} value={state.draft} onValueChange={value => { report(false); controller.setDraft(value); }}
      busy={generating} hasContent={!!view.attachments.length} inlineActionsOnNarrow variant="elevated" density="compact"
      submitDisabled={disconnected || state.pending || !!state.queued.length || view.blocked}
      rows={rows} placeholder={placeholder} label={en ? "AI prompt" : "对话输入"}
      onStop={() => controller.stop()} onSubmit={() => void run(send)}
      {...(attach && { addTransferFiles: (data: DataTransfer) => {
        if (!data.files.length) return false;
        void files.add(Array.from(data.files)).then(focus);
        return true;
      } })}
      {...((attach || options.slashCommands || options.references) && { renderInput: ({value,label,disabled,readOnly,submitMode,updateValue,submit}) =>
        <QuireChatRichInput value={value} disabled={disabled} readOnly={readOnly} tokens={tokens} label={label} submitMode={submitMode} rows={rows} placeholder={placeholder}
          resolveCandidates={(query, signal) => chatInputCandidates(controller, query, signal, !en)} onValueChange={updateValue}
          onTokensChange={next => { if (attach) attachMentions(state, files, tokens, next); update(next); }} onSubmit={submit}/> })}
      {...((!!state.queued.length || !!view.items.length) && { renderHeader: () => <>
        {!!view.items.length && <QuireAttachments items={view.items} layout="strip" label={en ? "Draft attachments" : "草稿附件"}
          onAction={({ action, attachmentId }) => {
            if (action === "remove") { files.remove(attachmentId); focus(); }
            if (action === "open") tools.preview(attachmentId);
          }}/>}
        {!!state.queued.length && <RequestQueue requests={state.queued} paused={!state.pending} locale={locale}
          resume={() => { void run(() => controller.resumeQueue()); focus(); }}
          withdraw={(item, edit) => {
            if (edit && item.attachments && !files.restore(item.attachments)) return;
            const prompt = controller.withdrawQueued(item.id);
            if (edit && prompt !== undefined) tools.addToDraft(prompt, undefined, item.references);
            else focus();
          }}/>}
      </> })}
      renderTools={() => <>
        {attach && <QuireIconButton label={labels.attachLabel} title={labels.attachLabel} variant="ghost" size="xs"
          data-ai-attach onClick={() => input.current?.click()}><QuireIcon name="paperclip" size={16}/></QuireIconButton>}
        {options.fixedAuthorizationMode ? <QuireTypography as="span" variant="helper">
          {options.authorizationPresentation?.[state.authorizationMode]?.label ?? (state.authorizationMode === "request-approval"
            ? en ? "Request approval" : "请求批准" : en ? "Full access" : "完全访问")}
        </QuireTypography> : options.authorizationModeSelection !== false && <AiChatAuthorizationSelect value={state.authorizationMode}
          disabled={state.pending} presentation={options.authorizationPresentation} onChange={mode => controller.selectAuthorizationMode(mode)}/>}
      </>}
      renderActions={() => queue && generating && content ? <>
        {steer && <QuireButton size="xs" variant="soft" color="primary" title={labels.steerTitle} disabled={view.blocked} onClick={() => void run(() => enqueue(true))}>{labels.steerLabel}</QuireButton>}
        {queueButton}
      </> : disconnected ? options.providerSettings && <QuireButton size="xs" variant="ghost" aria-label={connect} leading={<QuireIcon name="link"/>}
        onClick={() => options.providerSettings?.open({theme, locale})}>{en && phone ? "Connect" : connect}</QuireButton>
        : options.modelSelection !== false && !!state.models.length && <AiChatModelSelect menuRef={tools.modelMenu} models={state.models} disabled={state.pending}
          pinned={state.pinnedModelIds} thinkingLevel={state.thinkingLevel} onThinking={level => controller.selectThinkingLevel(level)}
          onPin={(id, pinned) => controller.pinModel(id, pinned)} value={state.selectedModelId} onChange={id => controller.selectModel(id)}/>}
      {...(queue && !generating && {renderSubmit: () => queueButton})}
      renderFooter={() => failed && queue ? <QuireTypography as="span" variant="helper" role="alert">{labels.failure}</QuireTypography>
        : view.reading ? <QuireButton size="xs" variant="text" onClick={files.cancel}>{view.notice} · {en ? "Cancel" : "取消"}</QuireButton>
        : view.notice ? <QuireTypography as="span" variant="helper" role="alert" className="qk-ai-chat__attachment-notice"
          data-ai-attachment-notice>{view.notice}</QuireTypography>
        : <QuireTypography as="span" variant="helper" className="qk-ai-chat__connection-status qk-ai-chat__secondary"
          data-ai-provider-status={options.providerStatus?.state}>{hint}</QuireTypography>}/>
    {attach && <input ref={input} hidden type="file" multiple aria-label={labels.pickLabel} accept={view.accept} onChange={event => {
      const filesPicked = Array.from(event.currentTarget.files ?? []);
      event.currentTarget.value = "";
      if (filesPicked.length) void files.add(filesPicked).then(focus);
    }}/>}
    <ChatStatus controller={controller} state={state} locale={locale} notice={tools.notice} compact={tools.compact}/>
  </div>;
}
