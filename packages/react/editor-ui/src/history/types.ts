import type { EditorUIActivitySource, EditorUIActivityLabels } from "@quirekit/editor-ui/activity";
export type { EditorUIActivitySource, EditorUIActivityLabels } from "@quirekit/editor-ui/activity";
import type { ActivityEvent, ActivityPage, ActivityStore, VersionStore, VersionRecord } from "@quirekit/edit-history";
import type { ReactNode } from "react";

/** One source of cursor-based activity or version rows. */
export type HistoryPageReader<T> = (cursor?: string) => Promise<ActivityPage<T>>;

/** Projection shared by store-backed and externally bound timelines. */
interface ActivityPresentation {
  /** Optional translations for all built-in controls. */ labels?: EditorUIActivityLabels;
  /** Include only the requested event families. */ kinds?: readonly string[] | undefined;
  /** Additional host-owned filters. */ filters?: ReactNode;
  /** Content between the filters and the timeline. */ hint?: ReactNode;
  /** Feedback for a previously located event. */ notice?: { id:string; text:string } | undefined;
  /** Resolve an anchor on demand against the current document. */ onLocate?: ((event: ActivityEvent) => void) | undefined;
  /** Control language. */ locale?: string;
  /** Local-only persistence. */ local?: boolean;
  /** Turn product-specific activity facts into a heading. */ describe?: (event: ActivityEvent) => string;
  /** Anchor-specific navigation or other product controls. */ renderActions?: (event: ActivityEvent) => ReactNode;
}

/** Activity for one document, with optional host-owned navigation. */
export interface EditorActivityProps extends ActivityPresentation {
  /** Store authorizing all requests. */ store: Pick<ActivityStore, "list" | "subscribe">;
  /** Document identifier. */ documentId: string;
  /** User passed through to the store policy. */ viewer?: string;
}

/** Activity from a host whose source is already bound to one document and viewer. */
export interface EditorBoundActivityProps extends ActivityPresentation {
  /** Authorization-aware listing and optional live updates. */ source: EditorUIActivitySource;
}

/** Version browser and host-authorized actions. */
export interface EditorVersionsProps {
  /** Store with snapshots. */ versions: Pick<VersionStore, "read" | "list">;
  /** Open document. */ documentId: string;
  /** Control language. */ locale?: string;
  /** Optional host command that persists a named version. */ save?: (name: string) => Promise<VersionRecord>;
  /** Restore by id through the owning editor's guarded transaction. */ restore?: (id: string) => Promise<{ ok: boolean }>;
}
