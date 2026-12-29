import type { EditorUIAnchoredOverlayAnchor, EditorUIContextCardProps } from "@quirekit/editor-ui/controls";
import type { ReactElement, ReactNode } from "react";
import type { QuireDialogRootProps, QuireDialogContentProps, QuireMenuProps, QuirePopoverRootProps } from "@quirekit/ui-react";

/** Controlled editor task with one dismissal policy for the entire surface. */
export interface EditorTaskDialogProps {
  /** Delegate Escape to an active nested editor before Ark dismisses its dialog. */
  onEscapeKeyDown?: QuireDialogRootProps["onEscapeKeyDown"];
  /** Host markers that keep portalled controls associated with the active editor. */
  popupAttributes?: Record<`data-${string}`, string>;
  /** Product surface styling, applied directly to the dialog. */ className?: string | undefined;
  /** Dialog state owned by the editor. */ show: boolean;
  /** Hide the header button in footer-driven forms without changing Escape handling. */ showClose?:boolean;
  /** Visible heading. */ title: string;
  /** Optional introduction. */ description?: string;
  /** Preferred dimensions. */ size?: QuireDialogContentProps["size"] | "wide";
  /** Limit from the extension. */ width?: QuireDialogContentProps["width"];
  /** Height chosen by the host. */ height?: QuireDialogContentProps["height"];
  /** Lock dismissal during commit. */ busy?: boolean;
  /** Let the editor remain interactive during a desktop task such as search. */ nonModal?: boolean;
  /** Disable when the initiating editor owns selection and focus restoration. */ restoreFocus?: boolean;
  /** Permit outside clicks. */ maskClosable?: boolean;
  /** Permit the Escape key. */ closeOnEsc?: boolean;
  /** Hide close for persistent actions. */ persistent?: boolean;
  /** Use the containing document for nested hosts. */ themeRoot?: HTMLElement | undefined;
  /** Form validation error. */ error?: string;
  /** Primary content. */ children?: ReactNode;
  /** Host completion controls. */ footer?: ReactNode;
  /** Dismiss the entire dialog. */ onClose: () => void;
  /** A form submission within this dialog. */ onSubmit?: () => void;
}

/** Explicit confirmation with localized affirmative and cancel controls. */
export interface EditorConfirmDialogProps extends Omit<EditorTaskDialogProps,"children" | "footer" | "onSubmit"> {
  /** Consequences of confirming. */ message: string;
  /** Negative action. */ cancelLabel: string;
  /** Positive action. */ confirmLabel: string;
  /** Destructive effects. */ destructive?: boolean;
  /** Confirm, without automatically closing on failure. */ onConfirm: () => void;
}

/** Password is scoped to the active opening attempt. */
export interface EditorPasswordDialogProps extends Omit<EditorTaskDialogProps,"show" | "children" | "footer" | "onSubmit"> {
  /** File identity. Absence means closed. */ name: string | undefined;
  /** Input label. */ label: string;
  /** Allow submitting an empty value. */ allowEmpty?: boolean;
  /** Negative action. */ cancelLabel: string;
  /** Positive action. */ openLabel: string;
  /** Check password using the file host. */ onSubmit: (password: string) => void;
}

/** An editor overlay is anchored to a selection or a trigger. */
export interface EditorOverlayProps {
  /** Menu or panel name. */ label: string;
  /** Visibility. */ show: boolean;
  /** Current point in CSS viewport pixels for virtual selections. */ anchor?: EditorUIAnchoredOverlayAnchor | null;
  /** Document-local portal; pair with the clipping viewport for a virtual document selection. */
  documentHost?: HTMLElement;
  /** Scrollport owning the retained selection. */
  viewport?: HTMLElement;
  /** Keep a document gesture at its exact position even across viewport edges. */
  unconstrained?: boolean;
  /** Remeasure the semantic target after resizing, never on a scroll. */
  resolveAnchor?: () => EditorUIAnchoredOverlayAnchor | null;
  /** Resident selection controls stack below document action panels. */
  layer?: "chrome" | "overlay";
  /** Interactive anchor in the same React tree. */ trigger?: ReactElement;
  /** Product portal target. */ themeRoot?: HTMLElement;
  /** Preferred side before collision detection. */ placement?: QuirePopoverRootProps["placement"];
  /** Overlay viewport width. */ width?: number | string;
  /** Overlay contents. */ children: ReactNode;
  /** Host updates visibility. */ onOpenChange: (open: boolean) => void;
}

/** Popup for both pointer menus and toolbar commands. */
export interface EditorPopupProps extends Omit<QuireMenuProps, "open" | "anchorPoint" | "ariaLabel" | "portalTarget"> {
  /** Visibility. */ show: boolean;
  /** Screen point or an explicit menu trigger. */ anchor?: { x: number; y: number } | null;
  /** Accessible name. */ label: string;
  /** Portal target. */ themeRoot?: HTMLElement;
}

/** Native slots and optional document overlay for the contextual toolbar. */
export interface ContextCardProps extends EditorUIContextCardProps {
  /** Commands in the toolbar. */ children?: ReactNode;
  /** Summary before the actions. */ leading?: ReactNode;
  /** Extra information below the toolbar. */ body?: ReactNode;
  /** Host for document-space fragments. */ documentHost?: HTMLElement;
  /** Editor viewport used when no explicit boundary is supplied. */ viewport?: HTMLElement;
  /** Dismissal by Escape or a press outside the editor. */ onClose: () => void;
}

/** One setting shown as a line that opens its controls. */
export interface EditorUISettingPopoverProps {
  /** Name of the setting. */ label: string;
  /** Name of the current value. */ text: string;
  /** CSS `background-image` or picture of the current value; null for none, undefined when several values differ. */ swatch: ReactNode;
  /** Editing is blocked. */ disabled?: boolean;
  /** Controls of the setting. */ children: ReactNode;
}
