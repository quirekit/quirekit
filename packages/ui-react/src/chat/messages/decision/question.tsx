import { chatQuestionModel, updateChatAnswer } from "@quirekit/ui/shared";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { QuireButton } from "../../../button/button";
import { useQuireKitMessages } from "../../../providers/context";
import { cx } from "../../../shared/classes";
import { FocusBoundary } from "../shared/focus";
import { QuestionField } from "./field";
import type { AnswerPatch, QuireChatQuestionProps } from "./types";

/** @param props - Question request and host-approved answers. @returns An isolated draft per request. */
export function QuireChatQuestion(props: QuireChatQuestionProps) {
  return <Request key={props.requestId} {...props} />;
}

/** @param props - Current request with stable identity. @returns A prompt, editable form or answer summary. */
function Request({ requestId, title, description, questions, state, presentation = "form", draft, defaultDraft = [], answers,
  error, onDraftChange, onOpen, onSubmit, className, ...rest }: QuireChatQuestionProps) {
  const labels = useQuireKitMessages("chat").question;
  const [local, setLocal] = useState(defaultDraft);
  const [pending, setPending] = useState<{ base: typeof defaultDraft; next: typeof defaultDraft }>();
  const [attempted, setAttempted] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const editable = state === "pending" || state === "failed";
  const prompt = presentation === "prompt";
  const approved = draft ?? local;
  const current = pending && pending.base === draft ? pending.next : approved;
  // Multiple inputs and submit may run before the host commits a controlled update.
  const latest = useRef(current);
  useLayoutEffect(() => { latest.current = current; }, [current]);
  const model = chatQuestionModel(state === "answered" ? answers ?? approved : current, labels.unanswered);
  useEffect(() => { if (state !== "answered") setExpanded(false); }, [state]);
  useEffect(() => { if (pending && pending.base !== draft) setPending(undefined); }, [draft, pending]);

  /** @param id - Question identity. @param patch - Newly edited value or free text. */
  function update(id: string, patch: AnswerPatch) {
    if (!editable) return;
    const next = updateChatAnswer(latest.current, id, patch);
    latest.current = next;
    // Keep pending edits until the host acknowledges a new draft object.
    if (draft === undefined) setLocal(next);
    else setPending({ base: draft, next });
    onDraftChange?.(next);
  }

  /** Validate every required choice before issuing one host-owned submission. */
  function submit() {
    if (!editable) return;
    setAttempted(true);
    const submission = chatQuestionModel(latest.current, labels.unanswered);
    if (!questions.some(submission.missing)) onSubmit?.({ requestId, answers: questions.map(submission.submitted) });
  }

  return <FocusBoundary {...rest} as="section" tabIndex={-1} aria-label={title} data-state={state} data-presentation={presentation}
    className={cx("qk-chat-question", prompt ? "qk-chat-question--prompt" : "qk-chat-decision", className)}>
    <div className="qk-chat-decision__heading">
      <strong className="qk-chat-decision__title">{title}</strong>
      {state !== "pending" && <span className="qk-chat-decision__state" data-state={state} role="status">{labels[state]}</span>}
    </div>
    {description && <p className="qk-chat-decision__description">{description}</p>}
    {prompt && editable && <div className="qk-chat-question__prompt-actions">
      <QuireButton size="sm" variant="outline" onClick={() => onOpen?.({ requestId })}>{labels.open}</QuireButton>
    </div>}
    {prompt && state === "answered" && <div className="qk-chat-question__prompt-actions">
      <QuireButton size="sm" variant="text" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
        {expanded ? labels.hideAnswers : labels.showAnswers}
      </QuireButton>
    </div>}
    {state === "answered" && (!prompt || expanded) ? <dl className="qk-chat-question__summary">
      {questions.map(question => <div key={question.id} className="qk-chat-question__answer">
        <dt className="qk-chat-question__answer-label">{question.title}</dt>
        <dd className="qk-chat-question__answer-value">{model.answerSummary(question)}</dd>
      </div>)}
    </dl> : !prompt && <div className="qk-chat-question__items">
      {questions.map((question, index) => <div key={question.id} className="qk-chat-question__item" data-question-id={question.id}>
        {questions.length > 1 && <p className="qk-chat-question__number">{labels.position(index + 1, questions.length)}</p>}
        <QuestionField question={question} id={requestId + "-" + question.id} model={model} attempted={attempted}
          readOnly={!editable} disabled={state === "expired"} update={patch => update(question.id, patch)} />
      </div>)}
    </div>}
    {state === "failed" && <p className="qk-chat-decision__error" role="alert">{error || labels.failed}</p>}
    {!prompt && (editable || state === "submitting") && <div className="qk-chat-decision__actions">
      <QuireButton size="sm" color="primary" variant="solid" busy={state === "submitting"} disabled={!editable}
        onClick={submit}>{labels.submit}</QuireButton>
    </div>}
  </FocusBoundary>;
}
