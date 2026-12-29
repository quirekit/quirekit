import { useMemo, useState } from "react";
import { getMdVersions } from "@quirekit/md-editor";
import { activityLabels, mdVersionView, describeActivity, locateActivity, getMdCommentsBridge, type MdActivityPanelOptions, type MdEditorPanelContext } from "@quirekit/md-editor/controls";
import { MdVersionList } from "./versions";
import { EditorUIActivityTimeline } from "@quirekit/editor-ui-react";
import { QuireSegmented, useQuireKitLocale } from "@quirekit/ui-react";
import type { MdActivityTimelineProps, MdReactPanel } from "../types";

/** @param props - Markdown anchors and a document activity store. @returns Timeline with live source navigation. */
export function MdActivityTimeline({ locate, reveal, ...props }: MdActivityTimelineProps) {
  const inherited = useQuireKitLocale();
  const locale = (props.locale ?? inherited).startsWith("en") ? "en" : "zh-CN";
  const labels = activityLabels[locale];
  const owner = useMemo(() => ({}), [props.store, props.documentId, props.viewer]);
  const [notice, setNotice] = useState<{ owner: object; id: string; status: keyof typeof labels.location }>();
  return <div className="md-activity qk-layout-section" data-md-activity>
    <EditorUIActivityTimeline {...props} labels={labels} locale={locale}
      describe={props.describe ?? (event => describeActivity(event, locale))}
      hint={props.local && <p className="md-activity__note qk-layout-caption">{labels.local}</p>}
      notice={notice?.owner === owner ? {id:notice.id, text:labels.location[notice.status]} : undefined}
      onLocate={locate && (event => {
        const location = locate(event);
        setNotice(location.status === "exact" ? undefined : { owner, id:event.id, status:location.status });
        if ("range" in location) reveal?.(location.range);
      })}/>
  </div>;
}

/** @param props - Activity records and versions of one Markdown document. @returns A source-aware timeline and version switcher. */
function ActivityPanel({ options, context }: { options: MdActivityPanelOptions; context: MdEditorPanelContext }) {
  const { editor, locale } = context;
  const [tab, setTab] = useState("records");
  const { text, views } = useMemo(() => mdVersionView(locale), [locale]);
  return <div className="md-activity-view qk-layout-column">
    {options.versions && <QuireSegmented className="md-activity-view__tabs" size="sm" equal value={tab} label={text.view} items={views}
      onValueChange={value => { if (value) setTab(value); }} />}
    {tab === "versions" && options.versions ?
      <MdVersionList versions={options.versions} documentId={options.documentId} locale={locale} controller={() => getMdVersions(editor)}
        source={() => editor.state.doc.toString()} /> :
      <MdActivityTimeline store={options.store} documentId={options.documentId} locale={locale}
        {...(options.viewer !== undefined && { viewer: options.viewer })} {...(options.local !== undefined && { local: options.local })}
        locate={event => locateActivity(editor.state, event, options.resolveTarget, getMdCommentsBridge(editor))} reveal={context.reveal} />}
  </div>;
}

/** @param options - Activity and version stores shared with MdActivity. @returns Native Markdown history panel. */
export function mdActivityPanel(options: MdActivityPanelOptions): MdReactPanel {
  return {
    id: "activity", icon: "history", label: { "zh-CN": activityLabels["zh-CN"].title, en: activityLabels.en.title },
    ...(options.defaultOpen !== undefined && { defaultOpen: options.defaultOpen }),
    render: context => <ActivityPanel context={context} options={options} />,
  };
}
