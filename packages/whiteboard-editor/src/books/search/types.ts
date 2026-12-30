import type { TaskContext } from "@quirekit/whiteboard-core";
import type { InkReading, SearchText } from "@quirekit/whiteboard";

export type FileTransaction = <T>(
  names: string[],
  mode: IDBTransactionMode,
  enqueue: (tx: IDBTransaction, set: (value: T) => void) => void
) => Promise<T>;

/** Optional host services. No model or private notes are accessed by the drawing package. */
export type WhiteboardSearchOptions = {
  /** Verified private passages, with newest human edits first. */
  notes?: (id: string, page: string, access: AbortSignal) => { key: string; rows: readonly SearchText[] };
  /** A literal reader for the exact ink in this snapshot only. */
  read?: (context: TaskContext) => Promise<readonly InkReading[]>;
};

export type LibraryConnection = Awaited<ReturnType<typeof import("../browser").openWhiteboardLibrary>>;
export type SearchPhase = "building" | "waiting" | "reading" | "ready" | "failed" | "offline";
export type ReadingStatus = {
  mode: import("@quirekit/whiteboard").BookSearchIndex["mode"];
  phase: SearchPhase;
  done: number;
  total: number;
};
export type SearchResult = import("@quirekit/whiteboard").BookSearchHit & {
  entry: import("@quirekit/whiteboard").WhiteboardBookEntry;
};
export type SearchDisplay = {
  status: ReadonlyMap<string, ReadingStatus>;
  hits: readonly SearchResult[];
  more: boolean;
  available: boolean;
};
export type ReadingAction = "authorize" | "pause" | "resume" | "clear" | "retry" | "correct";
export type SearchJob = {
  connection: LibraryConnection;
  entry: import("@quirekit/whiteboard").WhiteboardBookEntry;
  signal: AbortSignal;
  owner: Document;
  services: WhiteboardSearchOptions | undefined;
  publish: (index: import("@quirekit/whiteboard").BookSearchIndex, phase: SearchPhase, done: number) => void;
};
