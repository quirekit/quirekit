import type { ComponentPropsWithRef, ReactNode } from "react";
import type {
  QuireKitCardProps, QuireKitSeparatorProps, QuireKitSpaceProps, QuireKitTypographyElement,
  QuireKitTypographyProps
} from "@quirekit/ui/shared";

/** Native attributes and ref match the requested semantic tag. */
type NativeLayoutProps<Props, Tag extends keyof React.JSX.IntrinsicElements> =
  Omit<Props, "as"> & { /** Native element representing this layout. */ as?: Tag } &
  Omit<ComponentPropsWithRef<Tag>, keyof Props>;

/** Layout spacing with native attributes for the given container. */
export type QuireSpaceProps<Tag extends NonNullable<QuireKitSpaceProps["as"]> = "div"> =
  NativeLayoutProps<QuireKitSpaceProps, Tag>;

/** Static labelled or decorative boundary. */
export type QuireSeparatorProps = QuireKitSeparatorProps & ComponentPropsWithRef<"div">;

/** React children replace the automatic header, title, description and footer regions. */
export type QuireCardProps<Tag extends NonNullable<QuireKitCardProps["as"]> = "div"> =
  Omit<NativeLayoutProps<QuireKitCardProps, Tag>, "title" | "description"> & {
    /** Complete header replacing the default title, description and actions. */
    header?: ReactNode;
    /** Automatic header title, also naming the article or section. */
    title?: ReactNode;
    /** Additional context below the title. */
    description?: ReactNode;
    /** Automatic header actions. */
    trailing?: ReactNode;
    /** Trailing content after the body. */
    footer?: ReactNode;
  };

/** Semantic text with caller-supplied native attributes and optional typography role. */
export type QuireTypographyProps<Tag extends QuireKitTypographyElement = "p"> =
  NativeLayoutProps<QuireKitTypographyProps, Tag>;
