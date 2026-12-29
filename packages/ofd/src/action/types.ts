import type { OFDDestination } from "../document/types";
import type { OFDPathCommand } from "../model/types";
import type { OFDAttachment, OFDMedia } from "../resources";

/** One closed subpath of an action's explicit activation region. */
export interface OFDActionArea {
  /** Initial drawing point in the action owner's local millimetres. */
  readonly start: readonly [x: number, y: number];
  /** Drawing operations following the initial point. */
  readonly commands: readonly OFDPathCommand[];
}

/** Navigates to a coordinate or view on another page in the same document. */
export interface OFDGotoAction {
  /** Discriminator for an in-document coordinate action. */
  readonly type: "goto";
  /** Target page and optional view coordinates. */
  readonly destination: OFDDestination;
}

/** Navigates to a named document bookmark. */
export interface OFDGotoBookmarkAction {
  /** Discriminator for an in-document bookmark action. */
  readonly type: "goto-bookmark";
  /** Name of a bookmark declared by the same document. */
  readonly bookmark: string;
}

/** Play a document-owned audio stream. */
export interface OFDSoundAction {
  /** Sound target. */
  readonly type: "sound";
  /** Audio resource belonging to this document. */
  readonly media: OFDMedia;
  /** Integer volume in the inclusive range 0–100. Defaults to 100. */
  readonly volume?: number;
  /** Repeat indefinitely. Defaults to false. */
  readonly repeat?: boolean;
  /** Wait for playback to finish. Ignored when repeating. */
  readonly synchronous?: boolean;
}

/** Operate on a registered video, typically from its poster ImageObject. */
export interface OFDMovieAction {
  /** Movie target. */
  readonly type: "movie";
  /** Video resource belonging to this document. */
  readonly media: OFDMedia;
  /** Operation on this playback session. Defaults to Play. */
  readonly operator?: "Play" | "Pause" | "Resume" | "Stop";
}

/** Document-open targets are limited to internal navigation and package media. */
export type OFDDocumentOpenAction = OFDGotoAction | OFDGotoBookmarkAction | OFDSoundAction | OFDMovieAction;

/** Opens an external or relative URI. */
export interface OFDURIAction {
  /** Discriminator for a URI action. */
  readonly type: "uri";
  /** Required target URI. */
  readonly uri: string;
  /** Optional base URI for relative targets. */
  readonly base?: string;
}

/** Opens one attachment declared by the same document. */
export interface OFDGotoAttachmentAction {
  /** Discriminator for an attachment action. */
  readonly type: "goto-attachment";
  /** Target attachment owned by the same document. */
  readonly attachment: OFDAttachment;
  /** Whether a viewer should open the attachment in a new window. */
  readonly newWindow?: boolean;
}

/** One standard OFD action target supported by the standalone writer. */
export type OFDAction = (
  | OFDGotoAction
  | OFDGotoBookmarkAction
  | OFDURIAction
  | OFDGotoAttachmentAction
  | OFDSoundAction
  | OFDMovieAction
) & {
  /** Explicit activation area for a click, defaulting to the owning graphic's boundary when omitted. */
  readonly region?: readonly OFDActionArea[];
};
