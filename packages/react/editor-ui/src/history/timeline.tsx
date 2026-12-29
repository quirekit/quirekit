import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { groupActivities, type ActivityEvent } from "@quirekit/edit-history";
import { createEditorActivityPages, editorActivityChanges, editorActivityChoices, editorActivityFilter, editorActivityFormat,
  editorActivityLabels, editorActivitySource, toggleActivity, type EditorActivityPeriod } from "@quirekit/editor-ui/activity";
import { QuireAvatar, QuireButton, QuireSelect, QuireSwitch, QuireTimeline, useQuireKitLocale } from "@quirekit/ui-react";
import type { EditorActivityProps, EditorBoundActivityProps } from "./types";

/** @param props - Store or document-bound source. @returns The same history surface for both independent and product hosts. */
export function EditorUIActivityTimeline(props: EditorActivityProps | EditorBoundActivityProps) {
  const store = "store" in props ? props.store : undefined;
  const documentId = "documentId" in props ? props.documentId : undefined;
  const viewer = "viewer" in props ? props.viewer : undefined;
  const source = useMemo(() => store && documentId !== undefined ? editorActivitySource(store, documentId, viewer) : undefined,
    [store, documentId, viewer]);
  return <ActivityTimeline {...props} source={"source" in props ? props.source : source!}/>;
}

/** @param props - Scoped listing, labels and host actions. @returns Daily groups with only the selected details computed. */
function ActivityTimeline({ source, locale, local, describe = kind, labels:custom, filters, hint, notice, kinds,
  onLocate, renderActions }: EditorBoundActivityProps) {
  const inherited = useQuireKitLocale();
  const language = locale ?? inherited;
  const en = language.startsWith("en");
  const labels = custom ?? editorActivityLabels[en ? "en" : "zh-CN"];
  const [system, setSystem] = useState(true);
  const [period, setPeriod] = useState<EditorActivityPeriod>("all");
  const [selection, setSelection] = useState(() => ({ source, actor:"", expanded:new Set<string>(), details:new Set<string>() }));
  if (source !== selection.source) setSelection({ source, actor:"", expanded:new Set(), details:new Set() });
  const { actor, expanded, details } = selection;
  const filter = useMemo(() => editorActivityFilter(actor, system, period, kinds), [actor, system, period, kinds]);
  // The first render of a new document must never show the previous viewer's events.
  const pages = useMemo(createEditorActivityPages, [source]);
  const { events, actors, cursor, loading, failed } = useSyncExternalStore(pages.subscribe, pages.getSnapshot, pages.getSnapshot);
  useEffect(() => { pages.activate(source, filter); return pages.disconnect; }, [source, filter, pages]);
  const days = useMemo(() => groupActivities(events), [events]);
  const { members, periods } = useMemo(() => editorActivityChoices(actors, labels), [actors, labels]);
  const format = useMemo(() => editorActivityFormat(language), [language]);
  /** @param event - User-visible event. @param title - Optional precomputed heading. @returns A summary that can locate its live anchor. */
  function summary(event: ActivityEvent, title = describe(event)) {
    return <>{onLocate
      ? <QuireButton layout="content" type="button" className="qk-editor-activity__summary" onClick={() => onLocate(event)}>{title}</QuireButton>
      : <span className="qk-editor-activity__summary">{title}</span>}{renderActions?.(event)}</>;
  }
  return <>
    <div className="qk-editor-activity__filters qk-layout-row">
      <QuireSelect items={members} value={actor} onValueChange={id => setSelection({ ...selection, actor: id ?? "" })}
        label={labels.member} size="sm" width="auto"/>
      {filters}
      <QuireSelect items={periods} value={period} label={labels.period} size="sm" width="auto"
        onValueChange={id => setPeriod(id === "week" || id === "month" ? id : "all")}/>
      <QuireSwitch label={labels.system} size="sm" checked={system} onCheckedChange={setSystem}/>
    </div>
    {hint ?? (local && <small>{en ? "Saved on this device" : "仅保存在本机"}</small>)}
    {failed ? <p className="qk-editor-activity__note qk-layout-caption" role="alert">{labels.failed}{" "}
      <QuireButton size="xs" variant="ghost" onClick={() => void pages.load(!cursor)}>{labels.retry}</QuireButton>
    </p> : !loading && !events.length && <p className="qk-editor-activity__note qk-layout-caption">
      {actors.size && "noMatches" in labels ? labels.noMatches ?? labels.empty : labels.empty}
    </p>}
    {days.map(day => <section key={day.date} className="qk-editor-activity__day qk-layout-field">
      <h3 className="qk-editor-activity__date">{format.dayLabel(day.date)}</h3>
      <QuireTimeline items={day.groups.map(group => format.item(group, describe))} density="compact" label={format.dayLabel(day.date)}
        renderIndicator={({ index }) => {
          const person = day.groups[index]!.actor;
          return <QuireAvatar size="xs" name={person.name ?? person.id} src={person.avatar}/>;
        }}
        renderTitle={({ item, index }) => {
          const { actor:person, lead } = day.groups[index]!;
          return <><span className="qk-editor-activity__name">{person.name ?? person.id}</span>{summary(lead, item.title)}</>;
        }}
        renderContent={({ index }) => {
          const group = day.groups[index]!, { lead } = group;
          return <>
            {lead.content && details.has(lead.id) && <ActivityDetail event={lead}/>}
            {notice && group.events.some(event => event.id === notice.id) &&
              <p className="qk-editor-activity__note qk-layout-caption" role="status">{notice.text}</p>}
            <div className="qk-editor-activity__actions">
              {lead.content && <QuireButton size="xs" variant="ghost"
                onClick={() => setSelection({ ...selection, details: toggleActivity(details, lead.id) })}>
                {details.has(lead.id) ? labels.hideDetail : labels.detail}
              </QuireButton>}
              {group.events.length > 1 && <QuireButton size="xs" variant="ghost" aria-expanded={expanded.has(group.id)}
                onClick={() => setSelection({ ...selection, expanded: toggleActivity(expanded, group.id) })}>
                {expanded.has(group.id) ? labels.collapse : labels.expand(group.events.length - 1)}
              </QuireButton>}
            </div>
            {expanded.has(group.id) && <ol className="qk-editor-activity__nested qk-layout-field-tight">
              {group.events.slice(1).map(event => <li key={event.id}>
                <time dateTime={event.acceptedAt}>{format.timeLabel(event)}</time>{summary(event)}
              </li>)}
            </ol>}
          </>;
        }}/>
    </section>)}
    {cursor && <QuireButton size="sm" variant="ghost" busy={loading} onClick={() => void pages.load(false)}>{labels.more}</QuireButton>}
  </>;
}

/** @param event - Untranslated activity. @returns Its stable event family. */
function kind(event: ActivityEvent): string { return event.kind; }

/** @param props - Visible event with recorded content. @returns An inline diff or the original excerpts. */
function ActivityDetail({event}: {event: ActivityEvent}) {
  const changes = editorActivityChanges(event);
  return <div className="qk-editor-activity__detail qk-layout-field-tight">
    {changes ? <pre data-side="inline">{changes.map((part, key) => <span key={key} data-change={part.type}>{part.text}</span>)}</pre>
      : <>{event.content?.before && <pre data-side="before">{event.content.before}</pre>}
        {event.content?.after && <pre data-side="after">{event.content.after}</pre>}</>}
  </div>;
}
