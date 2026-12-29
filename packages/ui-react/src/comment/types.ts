import type { QuireKitCommentDraftProps, QuireKitCommentMention, QuireKitCommentMessage, QuireKitCommentRailProps,
  QuireKitCommentRailItem, QuireKitCommentThreadProps } from "@quirekit/ui/shared";
import type { ComponentPropsWithRef, ReactNode } from "react";
import type { QuireIconButtonProps } from "../button/types";

/** Compact labelled thread action. */
export interface QuireCommentActionProps extends Omit<QuireIconButtonProps, "size" | "inline" | "children"> {
  /** Registry icon. */
  icon: string;
}

/** Measured comments in document order. */
export interface QuireCommentRailProps extends QuireKitCommentRailProps {
  /** Body at an anchor. */
  renderItem: (item: QuireKitCommentRailItem) => ReactNode;
}

/** Reply and new message submission. */
export interface QuireCommentDraftProps extends QuireKitCommentDraftProps {
  /** Submit text and the mentions still present. */
  onSubmit?: ((body: string, mentions: QuireKitCommentMention[]) => void) | undefined;
  /** Cancel composition. */
  onCancel?: () => void;
}

/** Shared draft field. */
export interface CommentFieldProps extends QuireCommentDraftProps {
  /** Accessible label. */
  label: string;
  /** Action name. */
  submit: string;
  /** Existing message to edit. */
  initial?: QuireKitCommentMessage;
  /** Controlled reply draft. */
  value?: string;
  /** Reply draft update. */
  onValueChange?: (value: string) => void;
  /** Expand the reply field. */
  onFocus?: () => void;
  /** Reveal actions after focus. */
  showActions?: boolean;
}

/** Thread state can be managed locally or persisted by the document host. */
export interface QuireCommentThreadProps extends QuireKitCommentThreadProps {
  /** Attributes for the existing article when a host positions or measures the thread. */
  rootProps?: Omit<ComponentPropsWithRef<"article">, "children" | "dangerouslySetInnerHTML" | "title"> &
    { [attribute: `data-${string}`]: string | number | boolean | undefined };
  /** Message being edited. */
  editingId?: string | null;
  /** Edit target changes. */
  onEditingIdChange?: (id: string | null) => void;
  /** Persisted reply text. */
  replyDraft?: string;
  /** Reply text changes. */
  onReplyDraftChange?: (body: string) => void;
  /** Show reply actions. */
  replyOpen?: boolean;
  /** Reply mode changes. */
  onReplyOpenChange?: (open: boolean) => void;
  /** Jump to the anchor. */
  onActivate?: () => void;
  /** Close the thread. */
  onResolve?: () => void;
  /** Reopen a discussion. */
  onReopen?: () => void;
  /** Previous thread. */
  onPrevious?: () => void;
  /** Next thread. */
  onNext?: () => void;
  /** Send a reply. */
  onReply?: QuireCommentDraftProps["onSubmit"];
  /** Save an edited message. */
  onEdit?: (id: string, body: string, mentions: QuireKitCommentMention[]) => void;
  /** Delete a message or root thread. */
  onDelete?: (id: string) => void;
  /** Rich message body. */
  renderBody?: (message: QuireKitCommentMessage) => ReactNode;
  /** Host editor. */
  renderEditor?: (message: QuireKitCommentMessage) => ReactNode;
  /** Additional actions. */
  actions?: ReactNode;
}
