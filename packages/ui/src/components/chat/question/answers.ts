import type { QuireKitChatQuestionAnswer, QuireKitChatQuestionItem, QuireKitChatQuestionOption } from './types';

/**
 * @param answers - Current draft or confirmed answers.
 * @param unanswered - Localized placeholder for omitted answers.
 * @returns Display, validation and submission projections using the same choice rules.
 */
export function chatQuestionModel(answers: readonly QuireKitChatQuestionAnswer[], unanswered: string) {
  /** @param question - Visible question. @returns Its current draft or confirmed answer. */
  function answerFor(question: QuireKitChatQuestionItem): QuireKitChatQuestionAnswer | undefined {
    return answers.find(answer => answer.questionId === question.id);
  }

  /** @param question - Selection question. @returns Predefined choices followed by its optional free-text choice. */
  function optionsFor(question: QuireKitChatQuestionItem): readonly QuireKitChatQuestionOption[] {
    return question.customOption === undefined ? question.options ?? [] : [...(question.options ?? []), question.customOption];
  }

  /** @param question - Visible question. @returns Its current scalar or multiple value. */
  function valueFor(question: QuireKitChatQuestionItem): string | readonly string[] {
    return answerFor(question)?.value ?? (question.kind === 'multiple' ? [] : '');
  }

  /** @param question - Visible question. @returns A scalar suitable for RadioGroup or Textarea. */
  function scalarFor(question: QuireKitChatQuestionItem): string {
    const value = valueFor(question);
    return typeof value === 'string' ? value : '';
  }

  /** @param question - Visible question. @returns Ordered selected values. */
  function multipleFor(question: QuireKitChatQuestionItem): readonly string[] {
    const value = valueFor(question);
    return Array.isArray(value) ? value : [];
  }

  /** @param question - Visible question. @returns The preserved free-text choice draft. */
  function customFor(question: QuireKitChatQuestionItem): string {
    return answerFor(question)?.custom ?? '';
  }

  /** @param question - Selection question. @param value - Selected option values. @returns Whether the free-text choice is selected. */
  function hasCustomChoice(question: QuireKitChatQuestionItem, value: string | readonly string[] = valueFor(question)): boolean {
    if (question.customOption === undefined || question.kind === 'text') return false;
    return typeof value === 'string' ? value === question.customOption.value : value.includes(question.customOption.value);
  }

  /** @param question - Visible question. @returns Whether a selected free-text choice still lacks text. */
  function customMissing(question: QuireKitChatQuestionItem): boolean {
    return hasCustomChoice(question) && !customFor(question).trim();
  }

  /** @param question - Visible question. @returns Whether a required response is missing. */
  function missing(question: QuireKitChatQuestionItem): boolean {
    if (customMissing(question)) return true;
    if (question.required === false) return false;
    const value = valueFor(question);
    return typeof value === 'string' ? !value.trim() : value.length === 0;
  }

  /** @param question - Answered prompt. @returns Human-readable option labels or free text for transcript history. */
  function answerSummary(question: QuireKitChatQuestionItem): string {
    const answer = answers.find(item => item.questionId === question.id);
    const value = answer?.value;
    const values = value === undefined ? [] : typeof value === 'string' ? [value] : value;
    const visible = values.filter(item => item.trim()).map(item =>
      question.kind === 'text' ? item : item === question.customOption?.value
        ? answer?.custom?.trim() || unanswered
        : question.options?.find(option => option.value === item)?.label ?? item);
    return visible.length > 0 ? visible.join(' · ') : unanswered;
  }

  /** @param question - Original question. @returns Selected values without any inactive free-text draft. */
  function submitted(question: QuireKitChatQuestionItem): QuireKitChatQuestionAnswer {
    return {
      questionId: question.id, value: valueFor(question),
      ...(hasCustomChoice(question) ? { custom: customFor(question).trim() } : {})
    };
  }
  return { optionsFor, scalarFor, multipleFor, customFor, hasCustomChoice, customMissing, missing, answerSummary, submitted };
}

/**
 * @param answers - Most recent local draft, including edits not yet acknowledged by the host.
 * @param questionId - Stable question ID.
 * @param patch - Updated selection or free text.
 * @returns New draft retaining text when a free-text choice is temporarily deselected.
 */
export function updateChatAnswer(answers: readonly QuireKitChatQuestionAnswer[], questionId: string,
  patch: Partial<Pick<QuireKitChatQuestionAnswer, 'value' | 'custom'>>) {
  const previous = answers.find(answer => answer.questionId === questionId);
  const custom = patch.custom ?? previous?.custom;
  const answer: QuireKitChatQuestionAnswer = {
    questionId, value: patch.value ?? previous?.value ?? '', ...(custom === undefined ? {} : { custom })
  };
  return [...answers.filter(item => item.questionId !== questionId), answer];
}
