import { useLayoutEffect, useRef } from "react";
import { QuireCheckboxGroup } from "../../../fields/choice/group";
import { QuireRadioGroup } from "../../../fields/choice/radio";
import { QuireTextarea } from "../../../fields/text/textarea";
import { useQuireKitMessages } from "../../../providers/context";
import type { QuestionFieldProps } from "./types";

/** @param props - Question and active draft. @returns A single, multiple or free-text answer field. */
export function QuestionField({ question, id, model, attempted, readOnly, disabled, update }: QuestionFieldProps) {
  const labels = useQuireKitMessages("chat").question;
  const custom = useRef<HTMLDivElement>(null);
  const focusRequested = useRef(false);
  const selected = model.hasCustomChoice(question);
  const invalid = attempted && model.missing(question);
  const items = model.optionsFor(question);
  const common = { label: question.title, items, readOnly, disabled, invalid };

  /** @param value - New selection, preserving any earlier free-text draft. */
  function choose(value: string | readonly string[]) {
    focusRequested.current = !selected && model.hasCustomChoice(question, value);
    update({ value });
  }
  useLayoutEffect(() => {
    if (focusRequested.current && selected) custom.current?.querySelector("textarea")?.focus();
    focusRequested.current = false;
  }, [selected]);

  return <>
    {question.kind === "single"
      ? <QuireRadioGroup {...common} value={model.scalarFor(question)} onValueChange={value => choose(value ?? "")} />
      : question.kind === "multiple"
        ? <QuireCheckboxGroup {...common} value={model.multipleFor(question)} onValueChange={choose} />
        : <div className="qk-chat-question__text-field">
          <label className="qk-chat-question__label" htmlFor={id}>{question.title}</label>
          <QuireTextarea id={id} value={model.scalarFor(question)} placeholder={question.placeholder}
            readOnly={readOnly} disabled={disabled} invalid={invalid} rows={2} autoResize width="100%"
            onValueChange={value => update({ value })} />
        </div>}
    {question.customOption && selected && <div ref={custom} className="qk-chat-question__custom-field">
      <label className="sr-only" htmlFor={id + "-custom"}>{question.customOption.label}</label>
      <QuireTextarea id={id + "-custom"} value={model.customFor(question)}
        placeholder={question.customOption.placeholder ?? labels.customPlaceholder} readOnly={readOnly}
        disabled={disabled} invalid={attempted && model.customMissing(question)} rows={1} maxRows={6} autoResize
        width="100%" onValueChange={value => update({ custom: value })} />
    </div>}
    {question.description && <p className="qk-chat-question__description">{question.description}</p>}
    {invalid && <p className="qk-chat-question__required" role="alert">
      {model.customMissing(question) ? labels.customRequired : labels.required}
    </p>}
  </>;
}
