import type { ChatPartBindings } from "./types";

/** @param props - Native and message-specific props. @returns Renderers and requests kept off native elements. */
export function splitBindings<T extends ChatPartBindings>(props: T) {
  const { renderText, renderReasoning, renderToolInput, renderToolOutput, renderCustom, onAction, onAttachmentAction,
    onSourceNavigate, onConfirmationDecision, onQuestionDraftChange, onQuestionOpen, onQuestionSubmit, ...rest } = props;
  return {
    bindings: { renderText, renderReasoning, renderToolInput, renderToolOutput, renderCustom, onAction, onAttachmentAction,
      onSourceNavigate, onConfirmationDecision, onQuestionDraftChange, onQuestionOpen, onQuestionSubmit },
    rest
  };
}
