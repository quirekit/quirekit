import { createPortal } from "react-dom";
import { useCallback, useEffect, useRef, useState } from "react";
import { QuireAlert, QuireImage, QuireSkeleton, QuireButton, QuireIconButton, QuireIcon } from "@quirekit/ui-react";
import {
  createWhiteboardAssistant,
  prepareWhiteboardAssistant,
  whiteboardAssistantModule,
  whiteboardAssistantFailure,
  whiteboardMessages,
  type WhiteboardAssistant,
  type WhiteboardProposal,
  type WhiteboardEditor
} from "@quirekit/whiteboard-editor/controls";
import type { WhiteboardEditorProps } from "./types";

const chatModule = whiteboardAssistantModule("conversation", () => import("./conversation"), import.meta.url);

/** Warm both independent chunks without starting a provider or reading the document. */
export function prepareAssistant(): void {
  prepareWhiteboardAssistant();
  chatModule.prepare();
}

/** @param props - Active editor owner, locale and close action. @returns A single disposable proposal session. */
export function Assistant(props: {
  runtime: WhiteboardEditor;
  theme: WhiteboardEditorProps["theme"];
  locale: string;
  open: boolean;
  close: () => void;
  finish: () => void;
  retry: () => void;
}) {
  const host = useRef<HTMLElement>(null);
  const [ready, setReady] = useState<{
    task: WhiteboardAssistant;
    result: HTMLElement;
    storage: Storage;
    Chat: typeof import("@quirekit/ai-chat-react").AiDocumentAssistant;
  }>();
  const [connected, setConnected] = useState(false);
  const attached = useCallback((ask: unknown) => setConnected(!!ask), []);
  const [pending, setPending] = useState(false);
  const [candidate, setCandidate] = useState<WhiteboardProposal>();
  const [conflict, setConflict] = useState(false),
    [failed, setFailed] = useState<ReturnType<typeof whiteboardAssistantFailure>>();
  const text = whiteboardMessages(props.locale);
  useEffect(() => {
    let dead = false,
      task: WhiteboardAssistant | undefined;
    const chat = chatModule.open();
    void Promise.all([
      chat,
      createWhiteboardAssistant(props.runtime, host.current!.ownerDocument, value => {
        if (!dead) {
          setCandidate(value);
          setConflict(false);
        }
      }).then(next => {
        if (dead) next.destroy();
        else task = next;
        return next;
      })
    ])
      .then(([{ AiDocumentAssistant }, next]) => {
        if (!dead) setReady({ task: next, result:host.current!.ownerDocument.createElement("div"), Chat: AiDocumentAssistant, storage: host.current!.ownerDocument.defaultView!.localStorage });
      })
      .catch((error: unknown) => {
        if (!dead) setFailed(whiteboardAssistantFailure(error));
      });
    return () => {
      dead = true;
      task?.destroy();
    };
  }, [props.runtime]);
  /** Only the exact reviewed page can accept the proposal. */
  function apply(): void {
    if (candidate && ready?.task.apply(candidate)) props.finish();
    else setConflict(true);
  }
  return (
    <aside ref={host} className="qk-whiteboard-assistant" hidden={!props.open} aria-label={text.assistant}>
      {(!connected || failed) && (
        <div className="qk-whiteboard-assistant__startup" data-failed={failed || undefined}>
          <div className="qk-whiteboard-assistant__title">
            <QuireIcon name="bot" />
            Quire AI
            <QuireIconButton label={text.aiClose} onClick={props.close}>
              <QuireIcon name="close" />
            </QuireIconButton>
          </div>
          {failed ? (
            <QuireAlert
              color="danger"
              role="alert"
              description={text[failed]}
              actions={<QuireButton onClick={props.retry}>{text.aiRetry}</QuireButton>}
            />
          ) : (
            <div className="qk-whiteboard-assistant__loading" role="status" aria-label={text.aiLoading}>
              <QuireSkeleton width="58%" height="20px" />
              <QuireSkeleton width="84%" />
              <QuireSkeleton width="68%" />
              <QuireSkeleton height="96px" />
            </div>
          )}
        </div>
      )}
      {ready && candidate && createPortal(
        <div className="qk-whiteboard-assistant__review">
          <QuireImage src={candidate.preview} alt={text.exportPreview} preview width="100%" />
          {conflict && <QuireAlert role="alert" description={text.aiConflict} />}
          <div className="qk-whiteboard-assistant__actions">
            <QuireButton variant="ghost" disabled={pending} onClick={props.finish}>{text.aiDiscard}</QuireButton>
            <QuireButton variant="solid" color="primary" disabled={pending || conflict} onClick={apply}>
              {candidate.newPage ? text.aiInsert : text.aiApply}
            </QuireButton>
          </div>
        </div>, ready.result
      )}
      <div className="qk-whiteboard-assistant__chat">
        {ready && !failed && (
          <ready.Chat
            storage={ready.storage}
            onAskReady={attached}
            onError={error => setFailed(whiteboardAssistantFailure(error))}
            createDocument={ready.task.createDocument}
            startPage={ready.task.startPage}
            maxModelTurns={ready.task.maxModelTurns}
            theme={props.theme}
            locale={props.locale === "en" ? "en" : "zh-CN"}
            onPendingChange={setPending}
            operationResult={candidate ? {operationId: candidate.operationId, element: ready.result} : undefined}
            onClose={props.close}
          />
        )}
      </div>
    </aside>
  );
}
