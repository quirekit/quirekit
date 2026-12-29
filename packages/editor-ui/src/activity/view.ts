import { inlineDiff, type ActivityEvent, type ActivityFilter, type ActivityGroup, type InlineDiffPart } from "@quirekit/edit-history";
import type { EditorActivityPeriod, EditorUIActivityLabels } from "./types";

/**
 * @param actor - Selected member, empty for everyone.
 * @param system - Include system events.
 * @param period - Rolling window relative to the time of changing filters.
 * @param kinds - Allowed event families from the host.
 * @returns The query used for every page and push in this generation.
 */
export function editorActivityFilter(actor: string, system: boolean, period: EditorActivityPeriod, kinds?: readonly string[]): ActivityFilter {
  return {
    system,
    ...(actor && { actors: [actor] }),
    ...(kinds?.length && { kinds }),
    ...(period !== "all" && { since: new Date(Date.now() - (period === "week" ? 7 : 30) * 86_400_000).toISOString() }),
  };
}

/** @param ids - Current expansion state. @param id - Group or event identity. @returns Updated set. */
export function toggleActivity(ids: ReadonlySet<string>, id: string): Set<string> {
  const next = new Set(ids);
  if (!next.delete(id)) next.add(id);
  return next;
}

const inline = new WeakMap<ActivityEvent, readonly InlineDiffPart[] | null>();
/** @param event - Accepted immutable edit. @returns Cached inline changes only when both sides are present and complete. */
export function editorActivityChanges(event: ActivityEvent): readonly InlineDiffPart[] | null {
  if (!inline.has(event)) {
    const content = event.content;
    inline.set(event, content && !content.truncated && content.before !== undefined && content.after !== undefined
      ? inlineDiff(content.before, content.after) : null);
  }
  return inline.get(event)!;
}

/** @param actors - All known actors in this document and viewer. @param labels - Localized labels. @returns Filter options. */
export function editorActivityChoices(actors: ReadonlyMap<string, string>, labels: EditorUIActivityLabels) {
  const periods = (["all", "week", "month"] as const).map(value => ({ value, label: labels.periods[value] }));
  const members = [{ value: "", label: labels.everyone }, ...[...actors].map(([value, label]) => ({ value, label }))];
  return { periods, members };
}

/** @param locale - Product language. @returns Date and timeline rendering helpers with reusable formatters. */
export function editorActivityFormat(locale: string) {
  const time = new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit", hour12: false });
  const day = new Intl.DateTimeFormat(locale, { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
  /** @param date - UTC date without a time. @returns Localized calendar date. */
  const dayLabel = (date: string): string => day.format(new Date(date + "T00:00:00Z"));
  /** @param event - Confirmed event. @returns Localized clock time. */
  const timeLabel = (event: ActivityEvent): string => time.format(new Date(event.acceptedAt));
  /** @param group - Timeline group. @param describe - Localized summary. @returns Stable timeline row. */
  function item(group: ActivityGroup, describe: (event: ActivityEvent) => string) {
    return { key: group.id, title: describe(group.lead), time: timeLabel(group.lead), dateTime: group.lead.acceptedAt };
  }
  return { dayLabel, timeLabel, item };
}
