import { useMemo, useRef, useState } from "react";
import { useEditorVersionPages } from "@quirekit/editor-ui-react";
import { mdVersionView } from "@quirekit/md-editor/controls";
import { QuireButton, QuireInput, useQuireKitLocale } from "@quirekit/ui-react";
import type { VersionRecord } from "@quirekit/edit-history";
import type { MdVersionListProps } from "../types";
import { VersionPreview } from "./preview";

/** @param props - Store, controller and optional comparison target. @returns A list scoped to the current document. */
export function MdVersionList(props: MdVersionListProps) {
  const { controller, versions, documentId } = props;
  const inherited = useQuireKitLocale();
  const locale = (props.locale ?? inherited).startsWith("en") ? "en" : "zh-CN";
  const view = useMemo(() => mdVersionView(locale), [locale]);
  const { text } = view;
  const { pages, state } = useEditorVersionPages(versions, documentId);
  const [owner, setOwner] = useState(pages);
  const [name, setName] = useState("");
  const [selected, select] = useState<VersionRecord>();
  const root = useRef<HTMLDivElement>(null);
  if (pages !== owner) { setOwner(pages); select(undefined); setName(""); }

  /** Save the editor's source, omitting a title for automatic snapshots. */
  async function save() {
    const current = controller();
    if (current && await pages.save(() => current.save(name))) setName("");
  }

  return <div ref={root} className="md-versions qk-layout-section" data-md-versions="">
    {controller() && <form className="md-versions__save qk-layout-row" onSubmit={event => { event.preventDefault(); void save(); }}>
      <QuireInput value={name} onValueChange={setName} disabled={state.saving} placeholder={text.name} aria-label={text.name} size="sm" width="100%"/>
      <QuireButton type="submit" size="sm" busy={state.saving}>{text.save}</QuireButton>
    </form>}
    {state.saveFailed && <p className="md-versions__note qk-layout-caption" role="alert">{text.saveFailed}</p>}
    {state.failed ? <p className="md-versions__note qk-layout-caption" role="alert">{text.failed}{" "}
      <QuireButton size="xs" variant="ghost" onClick={() => void pages.load(!state.cursor)}>{text.retry}</QuireButton>
    </p> : !state.loading && !state.items.length && <p className="md-versions__note qk-layout-caption">{text.empty}</p>}
    <ol className="md-versions__list qk-layout-field-tight">
      {state.items.map(record => <li key={record.id}>
        <QuireButton layout="content" type="button" className="md-versions__item" data-trigger={record.trigger} onClick={() => select(record)}>
          <span className="md-versions__title">{view.title(record)}</span>
          <span className="md-versions__meta qk-layout-caption"><time dateTime={record.createdAt}>{view.date(record)}</time>{view.author(record)}</span>
        </QuireButton>
      </li>)}
    </ol>
    {state.cursor && <QuireButton size="sm" variant="ghost" busy={state.loading} onClick={() => void pages.load(false)}>{text.more}</QuireButton>}
    {selected && root.current && <VersionPreview key={selected.id} {...props} record={selected} owner={root.current} view={view} locale={locale}
      close={() => select(undefined)} restored={() => { select(undefined); void pages.load(true); }}/>}
  </div>;
}
