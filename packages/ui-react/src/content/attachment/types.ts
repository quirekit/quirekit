import type { QuireKitAttachmentActionDetails, QuireKitAttachmentProps, QuireKitAttachmentsProps } from "@quirekit/ui/shared";
import type { ComponentPropsWithRef, ReactNode } from "react";

/** Explicitly delegated file actions. */
interface Actions {
  /** Requests a host action without changing the collection or fetching a file. */
  onAction?: ((details: QuireKitAttachmentActionDetails) => void) | undefined;
}

/** One image or file projection. */
export interface QuireAttachmentProps extends QuireKitAttachmentProps, Actions, Omit<ComponentPropsWithRef<"div">, "children"> {}

/** Ordered files sharing a gallery and removal focus policy. */
export interface QuireAttachmentsProps extends QuireKitAttachmentsProps, Actions, Omit<ComponentPropsWithRef<"div">, "children"> {}

/** Actions on the file and on the active gallery item. */
export interface AttachmentActionsProps extends Pick<QuireKitAttachmentProps, "item">, Actions {
  /** Place actions directly on a strip thumbnail. */
  overlay?: boolean;
}

/** Native scroll owner shared by attachment and upload collections. */
export interface HorizontalStripProps {
  /** Enable scroll controls without remounting the underlying files. */
  enabled?: boolean;
  /** Accessible previous-page action. */
  previousLabel?: string;
  /** Accessible next-page action. */
  nextLabel?: string;
  /** One row of files. */
  children: ReactNode;
}
