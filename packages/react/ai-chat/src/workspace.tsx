import { useCallback, useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { QuireIconProvider, quireIconRegistry, QuireScrollArea, QuireChatMessageList, type QuireChatMessageListHandle, QuireLocaleProvider, useQuireKitLocale,
  QuireThemeProvider, defaultTheme, useQuireKitTheme } from "@quirekit/ui-react";
import { useChatTools } from "./tools/workspace";
import { ConversationSidebar } from "./conversations/navigation";
import { useChatViewport } from "./conversations/viewport";
import { DocumentResult } from "./transcript/result";
import { TaskProgress } from "./transcript/plan";
import { TaskUsage } from "./transcript/usage";
import { CompactionMarker } from "./transcript/compaction";
import { ProcessSteps } from "./transcript/process";
import { DocumentHeader } from "./document/header";
import { ChatResize } from "./document/resize";
import { DocumentStart } from "./document/start";
import { References, Sources, SteerNote, TurnText } from "./transcript/content";
import { SelectionQuote } from "./document/selection";
import { DocumentComposer } from "./document/composer";
import { chatWorkspaceShortcut, chatHeaderActions, chatReviewDraft, conversationPresentation, describeAiChatReviewOutcome, projectAiChatMessages, type AiChatOutcome, type ChatPlan, type AiChatExecutionTraceEntry, type AiChatReference, type ChatSourceLog, type AiChatCompaction, type AiChatProcessSequence, type AiChatReview } from "@quirekit/ai-chat/session";
import { AiChatDocumentReview } from "./review/card";
import type { AiChatWorkspaceProps } from "./types";

/** @param props - Current host session and extensions. @returns Controller-backed chat history, review and composer. */
export function AiChatWorkspace({ controller, locale, welcome, suggestions, avatar, operationResult, renderCustom, renderDetail, onClose, layout:requested = "side", startView, layouts, onLayoutChange }: AiChatWorkspaceProps) {
  const inherited = useQuireKitLocale(), language = (locale ?? inherited).startsWith("en") ? "en" : "zh-CN";
  const subscribe = useCallback((update: () => void) => controller.subscribe(update), [controller]);
  const state = useSyncExternalStore(subscribe, controller.getSnapshot, controller.getSnapshot);
  const { messages, reviews, documentEvents, outcome, checkpoints } = state;
  // Typing changes only the draft. Avoid projecting the conversation on every keypress.
  const switchModel = controller.options.modelSelection !== false && state.models.length > 1, compact = controller.options.responder.compact !== undefined;
  const ownTools = controller.options.tools, branch = state.conversations !== undefined, detailRenderer = !!renderDetail;
  const rows = useMemo(() => projectAiChatMessages({ messages, reviews, documentEvents, outcome, checkpoints }, language,
    { resume:true, switchModel, compact, branch, tools: ownTools, detailRenderer, resultOperation: operationResult?.operationId }), [messages, reviews, documentEvents, outcome, checkpoints, language, switchModel, compact, branch, ownTools, detailRenderer, operationResult?.operationId]);
  const list = useRef<QuireChatMessageListHandle>(null);
  const latestCompaction = useMemo(() => messages.at(-1)?.parts?.filter(part => part.kind === "compaction").at(-1)?.id, [messages]);
  useEffect(() => { if (state.compacting) list.current?.scrollToLatest(); }, [state.compacting]);
  const theme = useQuireKitTheme() ?? defaultTheme;
  const composerOnly = startView === "composer" && !rows.length;
  const { anchor, panel, phone, visible, inline, mount } = useChatViewport(!!onClose && !composerOnly);
  const directory = conversationPresentation(requested, phone, state, language);
  const { layout, listed } = directory;
  const prominent = !rows.length && !phone && !composerOnly && layout !== "side" && !welcome;
  const tools = useChatTools({controller, state, locale:language});
  const input = <DocumentComposer tools={tools} controller={controller} state={state} locale={language} phone={phone} prominent={prominent}/>;
  const workspace = <QuireThemeProvider theme={theme}><QuireIconProvider registry={quireIconRegistry}>
    <section ref={panel} className="qk-ai-chat" hidden={phone && !!onClose && !visible && !composerOnly} data-start-view={composerOnly ? "composer" : undefined} data-layout={layout} data-listed={listed || undefined}
      tabIndex={visible ? -1 : undefined} role={visible ? "dialog" : undefined} aria-modal={visible || undefined}
      data-qk-devtools-ignore-interactions data-empty={!rows.length || undefined} data-phone={visible || undefined}
      aria-label="Quire AI" data-ai-chat-workspace="true" onKeyDown={event => {
        const action = chatWorkspaceShortcut(event.nativeEvent, visible, chatHeaderActions(controller.options).disconnected);
        if (!action) return;
        event.preventDefault();
        if (action === "close") {
          event.stopPropagation();
          onClose?.();
        } else controller.cycleModel();
      }}>
      {!phone && !composerOnly && <ChatResize layout={layout} locale={language}/>}
      {listed && !composerOnly && state.conversations && <ConversationSidebar controller={controller} items={state.conversations}
        current={state.conversationId} pending={state.pending} locale={language}/>}
      <div className="qk-ai-chat__main">
        {!composerOnly && <DocumentHeader avatar={avatar} open={tools.open} state={state} controller={controller} locale={language} onClose={onClose} phone={phone} directory={directory} layouts={phone ? [] : layouts} onLayoutChange={onLayoutChange}/>}
        {rows.length ? <QuireChatMessageList ref={list} height="100%" messages={rows} conversationId={state.conversationId}
          label={language === "zh-CN" ? "对话内容" : "Conversation"} onAction={tools.onAction}
          renderText={({part}) => <TurnText conversation={state.conversationId} locale={language} part={part}/>}
          onAttachmentAction={event => tools.preview(event.attachmentId)}
          onQuestionDraftChange={event => controller.answerQuestion(event.partId, event.answers, true)}
          onQuestionSubmit={event => controller.answerQuestion(event.partId, event.answers)}
          renderCustom={({ part }) => part.name === "document-review"
            ? <AiChatDocumentReview review={part.data as AiChatReview} outcome={describeAiChatReviewOutcome(part.data as AiChatReview, documentEvents, controller.options.document, language)} onDecide={(id, value) => controller.decidePreview(id, value)}
              diagnostics={controller.options.diagnostics} resolveImage={controller.options.resolveImage}
              onRedo={() => tools.addToDraft(chatReviewDraft(language))}
              onLocate={controller.options.locateChange ? change => {
                controller.options.locateChange?.(part.data as AiChatReview, change);
                if (phone) onClose?.();
              } : undefined}/>
            : part.name === "operation-result" && operationResult && part.data === operationResult.operationId
              ? <div ref={target => { if (target && operationResult.element.parentNode !== target) target.append(operationResult.element); }}/>
            : part.name === "process-steps" ? <ProcessSteps sequence={part.data as AiChatProcessSequence} locale={language}
              unfolded={controller.options.openProcess === true && state.pending && (part.data as AiChatProcessSequence).messageId === state.messages.at(-1)?.id}/>
            : part.name === "compaction" ? <CompactionMarker locale={language} compaction={part.data as AiChatCompaction | undefined}
              stoppable={state.compacting === true} retryable={compact && !state.pending && part.id === latestCompaction}
              stop={() => controller.stop()} retry={() => void tools.compact()}/>
            : part.name === "assistant-detail" && renderDetail ? renderDetail(part.data)
            : renderCustom?.(part.name, part.data) ?? (
              part.name === "selection-quote" ? <SelectionQuote excerpt={part.fallback}/>
                : part.name === "steer" ? <SteerNote text={String(part.data)} locale={language}/>
                : part.name === "document-result" && outcome ? <DocumentResult key={part.id} result={part.data as AiChatOutcome}
                  controller={controller} state={state} locale={language} draft={tools.addToDraft} located={() => { if (phone) onClose?.(); }}/>
                : part.name === "task-progress" ? <TaskProgress task={part.data as ChatPlan} locale={language} controller={controller} tools={tools}/>
                : part.name === "task-usage" ? <TaskUsage task={part.data as AiChatExecutionTraceEntry} locale={language} tools={ownTools}/>
                : part.name === "sources" ? <Sources log={part.data as ChatSourceLog} locale={language} tools={tools}/>
                : part.name === "document-references" ? <References locale={language} items={part.data as readonly AiChatReference[]}
                  source={controller.options.references} located={() => { if (phone) onClose?.(); }}/>
                : typeof part.data === "string" ? part.data : part.fallback)} />
          : !composerOnly && <QuireScrollArea className="qk-ai-chat__welcome-area" contentClass="qk-ai-chat__welcome-content"
            label={language === "en" ? "Document assistant" : "文档助手"}>
            {welcome ?? <DocumentStart controller={controller} layout={layout} locale={language} place={tools.place}>{prominent && input}{suggestions}</DocumentStart>}
          </QuireScrollArea>}
        {(rows.length > 0 || !!welcome) && suggestions}
        {!prominent && input}
      </div>
    </section>
  </QuireIconProvider></QuireThemeProvider>;
  return <QuireLocaleProvider locale={language}>
    <span ref={anchor} className="qk-ai-chat__mount-anchor" aria-hidden="true"/>
    {inline ? workspace : mount && createPortal(workspace, mount)}
    {tools.dialog}
  </QuireLocaleProvider>;
}
