import type { QuireKitChatComposerContext, QuireKitChatComposerProps, QuireKitChatComposerInputProps,
  QuireKitChatComposerInstance, QuireKitChatComposerSubmitProps, QuireKitChatInputSelection, QuireKitChatInputSnapshot,
  QuireKitChatInputToken, QuireKitChatRichInputProps, QuireKitChatRichInputInstance, QuireKitChatSubmitDetails } from "@quirekit/ui/shared";
import type { AriaAttributes, HTMLAttributes, KeyboardEventHandler, ReactNode, Ref } from "react";

/** Native text model. */
interface DraftProps {
  /** Controlled text. */
  value?: string;
  /** Initial text. */
  defaultValue?: string;
  /** Requested text update. */
  onValueChange?: (text: string) => void;
}

/** A textarea with IME-aware submission. */
export interface QuireChatComposerInputProps extends DraftProps, Omit<QuireKitChatComposerInputProps, "modelValue">, AriaAttributes {
  /** Native field. */
  ref?: Ref<HTMLTextAreaElement>;
  /** Host shortcuts before submit handling. */
  onKeyDown?: KeyboardEventHandler<HTMLTextAreaElement>;
  /** Unmodified Enter. */
  onSubmit?: (details: QuireKitChatSubmitDetails) => void;
}

/** Send or interrupt an outstanding generation. */
export interface QuireChatComposerSubmitProps extends QuireKitChatComposerSubmitProps {
  /** Send the current draft. */
  onSubmit?: () => void;
  /** Interrupt the current reply. */
  onStop?: () => void;
}

/** Attachment, tools and input composition. */
export interface QuireChatComposerProps extends DraftProps, Omit<QuireKitChatComposerProps, "modelValue">,
  Omit<HTMLAttributes<HTMLDivElement>, "onSubmit" | "defaultValue" | "children" | "placeholder"> {
  /** Focus controller. */
  ref?: Ref<QuireKitChatComposerInstance>;
  /** Send allowed content. */
  onSubmit?: (details: QuireKitChatSubmitDetails) => void;
  /** Interrupt generation. */
  onStop?: () => void;
  /** Custom header with access to the composer state. */
  renderHeader?: (context: QuireKitChatComposerContext) => ReactNode;
  /** Custom leading with access to the composer state. */
  renderLeading?: (context: QuireKitChatComposerContext) => ReactNode;
  /** Custom input with access to the composer state. */
  renderInput?: (context: QuireKitChatComposerContext) => ReactNode;
  /** Custom tools with access to the composer state. */
  renderTools?: (context: QuireKitChatComposerContext) => ReactNode;
  /** Custom actions with access to the composer state. */
  renderActions?: (context: QuireKitChatComposerContext) => ReactNode;
  /** Custom submit with access to the composer state. */
  renderSubmit?: (context: QuireKitChatComposerContext) => ReactNode;
  /** Custom footer with access to the composer state. */
  renderFooter?: (context: QuireKitChatComposerContext) => ReactNode;
}

/** Semantic references, candidates and atomic undo. */
export interface QuireChatRichInputProps extends DraftProps, Omit<QuireKitChatRichInputProps, "modelValue" | "tokens"> {
  /** Controlled semantic references. */
  tokens?: readonly QuireKitChatInputToken[];
  /** Rebased references. */
  onTokensChange?: (tokens: readonly QuireKitChatInputToken[]) => void;
  /** Atomic edit. */
  onChange?: (snapshot: QuireKitChatInputSnapshot) => void;
  /** UTF-16 selection. */
  onSelectionChange?: (selection: QuireKitChatInputSelection) => void;
  /** Unmodified Enter after candidate handling. */
  onSubmit?: (snapshot: QuireKitChatInputSnapshot) => void;
  /** Failure of the current search. */
  onCandidateError?: (error: unknown) => void;
  /** Focus, selection and current atomic snapshot. */
  ref?: Ref<QuireKitChatRichInputInstance>;
}
