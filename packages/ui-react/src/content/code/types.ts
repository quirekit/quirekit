import type {
  QuireKitClipboardErrorDetails, QuireKitCodeBlockHeaderProps, QuireKitCodeBlockLineSlotProps,
  QuireKitCodeBlockNavigationSlotProps, QuireKitCodeBlockProps, QuireKitCodeBlockSlotProps,
  QuireKitProsePreviewMode, QuireKitProsePreviewProps
} from "@quirekit/ui/shared";
import type { ComponentPropsWithRef, CSSProperties, ReactNode } from "react";
import type { QuireProseCodeInfo } from "../../prose/types";

/** Native source container with copy notifications. */
interface SourceContainer extends Omit<ComponentPropsWithRef<"div">, "children" | "title" | "onCopy"> {
  /** Header title replacing filename and syntax label. */
  title?: ReactNode;
  /** Called only after a successful system write. */
  onCopy?: (() => void) | undefined;
  /** Rejected writes keep the retry control available. */
  onCopyError?: ((details: QuireKitClipboardErrorDetails) => void) | undefined;
}

/** Optional theme bridge for portalled code actions. */
export interface QuireCodeBlockActionContext {
  /** Spread onto the portalled content to retain a forced scheme. */
  contentProps: {
    /** Explicit color scheme for the portal. */
    "data-qk-scheme"?: "dark" | "light";
    /** Matching palette, excluding typography and density. */
    style?: CSSProperties;
  };
}

/** Reusable header for host-owned editable source. */
export interface QuireCodeBlockHeaderProps extends QuireKitCodeBlockHeaderProps, SourceContainer {
  /** Controls before the built-in copy action. */
  actions?: ReactNode;
}

/** Read-only source with optional host-rendered syntax, lines and navigation. */
export interface QuireCodeBlockProps extends QuireKitCodeBlockProps, SourceContainer {
  /** Action area and optional theme bridge. */
  actions?: ReactNode | ((context: QuireCodeBlockActionContext) => ReactNode);
  /** External tabs or other file navigation. */
  navigation?: ReactNode | ((context: QuireKitCodeBlockNavigationSlotProps) => ReactNode);
  /** Custom line text inside numbered and annotated rows. */
  renderLine?: (context: QuireKitCodeBlockLineSlotProps) => ReactNode;
  /** Custom full-body renderer overriding individual line rendering. */
  renderCode?: (context: QuireKitCodeBlockSlotProps) => ReactNode;
  /** Controlled disclosure request. */
  onCollapsedChange?: (collapsed: boolean) => void;
}

/** Normalized fenced source metadata passed to highlighters. */
export interface QuireProseSourceContext extends QuireKitCodeBlockSlotProps {
  /** Resolved optional filename. */
  filename: string | undefined;
  /** Original line hints from the document. */
  highlights: readonly number[] | undefined;
  /** Original fence metadata. */
  meta: string | undefined;
}

/** Fenced document source with embedded or standalone defaults. */
export interface QuireProseSourceProps extends Omit<QuireCodeBlockProps, "code" | "language" | "filename" | "renderCode">, QuireProseCodeInfo {
  /** Embedded source opens by default. Document fences start collapsed unless explicitly configured. */
  presentation?: "document" | "embedded";
  /** Custom source subtree. */
  children?: ReactNode | ((context: QuireProseSourceContext) => ReactNode);
  /** Explicit highlighter, taking precedence over children. */
  renderCode?: (context: QuireProseSourceContext) => ReactNode;
}

/** A live preview and a lazily created, retained source panel. */
export interface QuireProsePreviewProps extends Omit<ComponentPropsWithRef<"div">, "defaultValue">, QuireKitProsePreviewProps {
  /** Current controlled panel. */
  value?: QuireKitProsePreviewMode;
  /** Requested panel change. */
  onValueChange?: (value: QuireKitProsePreviewMode) => void;
  /** Deferred source content. Omit to show only the preview. */
  source?: ReactNode | (() => ReactNode);
}
