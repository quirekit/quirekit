import type { WhiteboardDocument, WhiteboardBookEntry, WhiteboardPageInfo } from "@quirekit/whiteboard";
import type { WhiteboardEditor, WhiteboardEditorOptions } from "../board/types";

/** Only trusted host configuration can select a device workspace. */
export interface WhiteboardFilesOptions {
  /** Private note and optional vision services scoped to this workspace. */
  readonly search?: import("./search/types").WhiteboardSearchOptions | undefined;
  /** Account and file space, independent of any uploaded content. */ readonly namespace: string;
  /** End the file view and all outstanding storage operations on sign-out. */ readonly access?: AbortSignal | undefined;
  /** @param editor - Live single-page API. @param id - Internal file ID. */
  onPageReady?(editor: WhiteboardEditor, id: string): void;
  /** @param id - Stable internal file identity. @returns Fresh, file-scoped extensions including private notes. */
  extensions?(id: string): WhiteboardEditorOptions["extensions"];
}
export type FileAction =
  | import("./search/types").ReadingAction
  | "new"
  | "snapshot"
  | "open"
  | "rename"
  | "copy"
  | "export"
  | "draft"
  | "discard"
  | "previous"
  | "remove"
  | "rescue"
  | "leave";
export type FileQuestion = {
  hit?: import("./search/types").SearchResult;
  action: FileAction;
  entry: WhiteboardBookEntry | undefined;
  name: string | undefined;
};
export type FilePage = {
  document: WhiteboardDocument;
  info: WhiteboardPageInfo;
  extensions: WhiteboardEditorOptions["extensions"];
  index: number;
  key: string;
};
export type FileStatus = "pending" | "saving" | "saved" | "drafted" | "failed";
export type FilesView = {
  search: import("./search/types").SearchDisplay;
  rows: readonly WhiteboardBookEntry[];
  current: WhiteboardBookEntry | undefined;
  page: FilePage | undefined;
  status: FileStatus;
  ready: boolean;
  busy: boolean;
  switching: boolean;
  error: string;
  question: FileQuestion | undefined;
  filter: string;
  expanded: string;
  unreadable: boolean;
};
export type FilesHost = {
  options: WhiteboardFilesOptions;
  source: WhiteboardEditor;
  owner: Document;
  title: string;
  locale: string;
  changed: (view: FilesView) => void;
  dismiss: () => void;
};
