import type { ActivityEvent, ActivityPage, ActivityQuery } from "@quirekit/edit-history";

/** A document and viewer bound by the product that owns the store. */
export interface EditorUIActivitySource {
  /** @param query - Filters and continuation. @returns Matching records, newest first. */
  list(query: Omit<ActivityQuery, "documentId" | "viewer">): Promise<ActivityPage<ActivityEvent>>;
  /** @param after - Latest confirmed sequence. @param receive - Newly confirmed event. @returns Subscription cleanup. */
  subscribe?(after: number, receive: (event: ActivityEvent) => void): () => void;
  /** Polling interval when the source has no push channel. */
  readonly refreshMs?: number;
}

/** Localized labels shared by activity panels. */
export interface EditorUIActivityLabels {
  /** Actor selector. */ readonly member: string;
  /** No actor restriction. */ readonly everyone: string;
  /** Date selector. */ readonly period: string;
  /** Date ranges. */ readonly periods: Readonly<Record<"all" | "week" | "month", string>>;
  /** Whether system events are included. */ readonly system: string;
  /** Unavailable store. */ readonly failed: string;
  /** Retry a failed query. */ readonly retry: string;
  /** No history. */ readonly empty: string;
  /** Empty filtered result. */ readonly noMatches?: string;
  /** Open event diff. */ readonly detail: string;
  /** Close event diff. */ readonly hideDetail: string;
  /** @param count - Further events. @returns Expand group label. */
  expand(count: number): string;
  /** Close event group. */ readonly collapse: string;
  /** Continue listing. */ readonly more: string;
}
