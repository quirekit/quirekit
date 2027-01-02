import type { zhCN } from "./zh-cn";
/** Complete feature-owned interface catalogue, separate from canonical drawing data. */
export type WhiteboardMessages = {
  readonly [Key in Exclude<keyof typeof zhCN, "exportPdf" | "pdf" | "touchHint" | "imageSource" | "aiDownload" | "aiStorage">]: string;
} & {
  /** Reading copy of an annotated original. */
  readonly exportPdf?: string;
  /** Failure opening the selected PDF. */
  readonly pdf?: string;
  /** Recovery after a failed assistant download. */
  readonly aiDownload?: string;
  /** Recovery when the browser denies access to assistant settings. */
  readonly aiStorage?: string;
  /** Optional for hosts with an existing desktop-only message catalogue. */
  readonly touchHint?: string;
  /** Optional for hosts predating editable image imports. */
  readonly imageSource?: string;
};
