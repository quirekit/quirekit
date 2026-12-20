import type {
  QuireKitChatConfirmationDecision, QuireKitChatConfirmationProps, QuireKitChatQuestionAnswer, QuireKitChatQuestionItem,
  QuireKitChatQuestionOpenDetails, QuireKitChatQuestionProps, QuireKitChatQuestionSubmitDetails, chatQuestionModel
} from "@quirekit/ui/shared";
import type { ReactNode } from "react";
import type { ChatSurfaceProps } from "../shared/types";

/** A request for an explicit permission or review decision. */
export interface QuireChatConfirmationProps extends QuireKitChatConfirmationProps, ChatSurfaceProps {
  /** Optional host-owned detail, such as a diff viewer. */
  children?: ReactNode;
  /** Requested decision, with no implicit approval or execution. */
  onDecide?: (details: QuireKitChatConfirmationDecision) => void;
}

/** Host-approved answers with local draft editing or a prompt for a separate form. */
export interface QuireChatQuestionProps extends QuireKitChatQuestionProps, ChatSurfaceProps {
  /** Most recent draft, including temporarily inactive custom choices. */
  onDraftChange?: (draft: readonly QuireKitChatQuestionAnswer[]) => void;
  /** Request the host's answer form in prompt mode. */
  onOpen?: (details: QuireKitChatQuestionOpenDetails) => void;
  /** Submitted answers in question order. */
  onSubmit?: (details: QuireKitChatQuestionSubmitDetails) => void;
}

/** Editable fields of a single question response. */
export type AnswerPatch = Partial<Pick<QuireKitChatQuestionAnswer, "value" | "custom">>;

/** Shared validation and input state of a single question. */
export interface QuestionFieldProps {
  /** Current item. */
  question: QuireKitChatQuestionItem;
  /** Unique DOM identifier within the request. */
  id: string;
  /** Choice and answer projection. */
  model: ReturnType<typeof chatQuestionModel>;
  /** Show validation only after a submission attempt. */
  attempted: boolean;
  /** Preserve the draft while a submission is pending. */
  readOnly: boolean;
  /** Expired requests cannot be edited. */
  disabled: boolean;
  /** Set a choice or update its text. */
  update: (patch: AnswerPatch) => void;
}
