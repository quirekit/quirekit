import type { ComponentPropsWithRef, ElementType, ReactNode } from "react";

/** Native tag names available to Markdown and other host renderers. */
export type QuireKitProseTag = keyof typeof import("./mapping").quireProseComponents;

/** Host-specific renderers can replace individual semantic elements. */
export type QuireKitProseComponentMap = Readonly<Partial<Record<QuireKitProseTag, ElementType>>>;

/** Heading semantics use a caller-provided stable ID. */
export interface QuireProseHeadingProps extends ComponentPropsWithRef<"h1"> {
  /** Add a permalink around the contents when id is present. */
  anchor?: boolean;
}

/** Code supplied by a document renderer. Only the code text is displayed by default. */
export interface QuireProseCodeInfo {
  /** Exact unescaped code string. */
  code?: string | undefined;
  /** Optional syntax name. */
  language?: string | null | undefined;
  /** Optional filename used as the accessible name. */
  filename?: string | null | undefined;
  /** Highlighted lines for a custom renderer. */
  highlights?: readonly number[] | undefined;
  /** Other metadata for the custom renderer. */
  meta?: string | null | undefined;
}

/** Native preformatted code block with an optional custom highlighter. */
export interface QuireProsePreProps extends Omit<ComponentPropsWithRef<"pre">, "children">, QuireProseCodeInfo {
  /** Replaces the fallback code element. */
  children?: ReactNode | ((info: QuireProseCodeInfo) => ReactNode);
}

/** Native inline image with explicit alternative text. */
export interface QuireProseImgProps extends Omit<ComponentPropsWithRef<"img">, "children" | "dangerouslySetInnerHTML"> {
  /** Image URL chosen by the host. */
  src: string;
  /** Accessible description, or an empty string for a decorative image. */
  alt: string;
}

/** A titled content section with optionally collapsible body. */
export interface QuireProseContainerProps extends ComponentPropsWithRef<"section"> {
  /** Visible section heading and basis for the disclosure's accessible name. */
  title: string;
  /** Surface and border tone. */
  tone?: "neutral" | "info" | "success" | "warning" | "danger";
  /** Show the disclosure control. */
  collapsible?: boolean;
  /** Controlled visibility. */
  open?: boolean;
  /** Initial uncontrolled visibility. */
  defaultOpen?: boolean;
  /** Requested visibility. */
  onOpenChange?: (open: boolean) => void;
}

/** Source file viewer that mounts only the selected file. */
export interface QuireProseFilesProps extends Omit<ComponentPropsWithRef<"div">, "children" | "defaultValue"> {
  /** Ordered source paths. */
  files: readonly string[];
  /** Accessible name for the source selector. */
  label?: string;
  /** Controlled path. */
  value?: string;
  /** Initially selected path. */
  defaultValue?: string;
  /** Requested path. */
  onValueChange?: (file: string) => void;
  /** Content for the selected file. */
  children: (file: string) => ReactNode;
}
