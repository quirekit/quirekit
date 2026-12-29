import type { SourceAnchor } from "@quirekit/msfe-core";

/** One explicitly activated Markdown link, independent of the live caret. */
export interface MdLinkContext {
  /** Original source occurrence; invalidated when its text changes. */ readonly anchor: SourceAnchor;
  /** Decoded safe address captured from source. */ readonly url: string;
  /** Viewport geometry captured once at activation. */ readonly position: { readonly left: string; readonly top: string };
}

/** One resolved host preview with the position of its link in the viewport. */
export type MdLinkPreview = {
  /** Safe link target. */ readonly url:string;
  /** Modeless overlay anchor at the start of the link's bottom edge. */
  readonly anchor:{ readonly left:string; readonly top:string };
} & (
  | { readonly content:import("@quirekit/msfe-link").TextLinkCard; readonly preview?:never }
  | { readonly preview:import("../../commands/types").MdDocumentPreview; readonly content?:never }
);
