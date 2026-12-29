import { dataViewMessages } from "@quirekit/data-view-editor/controls";
import { useEffect, useMemo, useState } from "react";
import { v4 as uuid } from "uuid";
import { applyDataViewOperations, blankDataRecord, createDataViewDraft, replaceDataView, serializeDataView, type DataOperation, type DataView } from "@quirekit/data-view";
import { QuireButton, QuireIcon, QuireIconButton, QuireInput, QuireSelect, useQuireKitLocale, useQuireNarrowLayout } from "@quirekit/ui-react";
import { useEditorTask } from "@quirekit/editor-ui-react";
import { FieldEditor } from "./field";
import { Query } from "./query";
import { Records } from "./records";
import { useSnapshot } from "./snapshot";
import type { DataViewInlineProps, DataViewWorkspaceProps } from "./types";

/** @param props - Host-owned or local history. @returns Shared view, query and record controls. */
function Workspace(props: DataViewWorkspaceProps | DataViewInlineProps) {
  const [root, observe] = useState<HTMLElement | null>(null);
  const compact = useQuireNarrowLayout(root);
  const en = useQuireKitLocale().startsWith("en");
  const t = dataViewMessages(en);
  const { external, error: snapshotError } = useSnapshot(props, en);
  const inline = "commit" in props;
  // The inline host can publish its next revision before resolving the write.
  // Keep that receipt alive so navigation can verify the acknowledged value.
  const { busy, run, error } = useEditorTask(inline ? props.value.id : props.value);
  const draft = useMemo(() => inline ? null : createDataViewDraft(props.value), [props.value, inline]);
  const [revision, invalidate] = useState(0);
  const value = useMemo(() => draft?.read() ?? props.value, [draft, props.value, revision]);
  const [active, setActive] = useState(value.defaultViewId);
  const [search, setSearch] = useState("");
  const [schema,selectField] = useState<{id:string;anchor:HTMLElement}>();
  useEffect(() => { setActive(props.value.defaultViewId); setSearch(""); selectField(undefined); }, [props.value.id, props.value.defaultViewId]);
  const view = value.views.find(v => v.id === active) ?? value.views[0]!;
  const data = value.source.kind === "inline" ? value.source.dataset : external;
  const pending = busy || (!inline && !!props.busy);
  const locked = !!props.readOnly || pending;
  const writable = !locked && value.source.kind === "inline";
  const history = draft ?? { canUndo: inline && !!props.undo, canRedo: inline && !!props.redo };

  /** @param update - One user intent. @returns Whether this exact edit was accepted by the mapped host or local draft. */
  async function publish(update: DataView | (() => DataOperation)): Promise<boolean> {
    if (locked) return false;
    let accepted = false;
    await run(async signal => {
      let next;
      if (typeof update === "function") {
        if (value.source.kind !== "inline") return;
        const version = { baseRevision: value.source.dataset.revision, revision: uuid() };
        const operation = update();
        const options = operation.type === "add-field" ? {showAddedFieldsIn: view.id} : undefined;
        if (inline) next = applyDataViewOperations(value, [operation], version, options);
        else draft!.apply([operation], version, options);
      } else if (inline) next = replaceDataView(value, update);
      else draft!.replaceView(update);
      if (inline && next) {
        const result = await props.commit({ base: serializeDataView(value), value: next });
        signal.throwIfAborted();
        if (!result.accepted) throw new Error(result.message ?? (t.saveError));
      } else invalidate(v => v + 1);
      accepted = true;
    });
    return accepted;
  }
  /** @param action - History operation owned by this workspace or the embedding editor. */
  function move(action: "undo" | "redo") {
    if (locked) return;
    if (inline) props[action]?.();
    else if (draft?.[action]()) invalidate(v => v + 1);
  }
  const projection = data && {data, view, compact, en, locked, pending, readOnly:!!props.readOnly,
    editField: (id:string, anchor:HTMLElement) => selectField({id,anchor}),
    change:publish, apply:!props.readOnly && value.source.kind === "inline" ? publish : undefined};
  const searchLabel = t.search;
  const field = <div className="dv-search"><QuireInput type="search" aria-label={searchLabel} placeholder={searchLabel+"…"}
    maxLength={256} clearable size="sm" leading={<QuireIcon name="search"/>} value={search} onValueChange={setSearch} width="100%"/></div>;
  const header = <header className="dv-toolbar">
    <div className="dv-view-select"><QuireSelect label={t.switchView} variant="outline" width="100%" contentWidth="220px"
      items={value.views.map(v => ({ label: v.name, value: v.id }))} value={view.id} disabled={pending}
      onValueChange={id => { if (id) setActive(id); }}/></div>
    <span className="dv-spacer"/>
    {inline && projection && <>{field}<Query {...projection} key={view.id}/></>}
    {!inline && (["undo", "redo"] as const).map(action => {
      const label = action === "undo" ? t.undo : t.redo;
      const disabled = locked || !(action === "undo" ? history.canUndo : history.canRedo);
      return compact ? <QuireIconButton key={action} variant="ghost" label={label} disabled={disabled}
          onClick={() => move(action)}><QuireIcon name={action}/></QuireIconButton>
        : <QuireButton key={action} variant="ghost" leading={<QuireIcon name={action}/>} disabled={disabled}
          onClick={() => move(action)}>{label}</QuireButton>;
    })}
    {data && value.source.kind === "inline" && !props.readOnly && <QuireButton className="dv-add-record" data-dv-add-record variant="solid" color="primary"
      disabled={!writable} onClick={() => publish(() => ({ type:"insert-record",record:blankDataRecord(data,uuid()) }))}>
      {t.addRecord}
    </QuireButton>}
  </header>;
  const content = <>
    {header}
    {!inline && value.source.kind !== "inline" && <p className="dv-notice">{t.externalNotice}</p>}
    {(error || snapshotError) && <p className="dv-error" role="alert">{error || snapshotError}</p>}
    {projection ? <>
      {!inline && <>{field}<Query {...projection} key={view.id}/></>}
      <div role="region" aria-label={view.name}><Records key={JSON.stringify([data?.id,view.id])} {...projection} error={error} search={search}/></div>
      {inline && view.type === "board" && <footer className="dv-inline-summary">
        <span>{search ? t.all+" " : ""}{t.summary(projection.data.records.length,projection.data.fields.length)}</span>
        {props.readOnly && <span>{t.readOnly}</span>}
      </footer>}
      {schema && !props.readOnly && <FieldEditor key={schema.id} {...projection} {...schema} error={error} close={() => selectField(undefined)}/>}
    </> : !snapshotError && <p role="status">{props.provider ? t.loading : t.providerMissing}</p>}
  </>;
  return <section ref={observe} className={inline ? "dv-workspace dv-inline" : "dv-workspace"} tabIndex={-1}
    data-qk-not-prose={inline ? "" : undefined} aria-label={inline ? t.dataView : t.workspace} onKeyDown={event => {
      if (event.nativeEvent.isComposing || !(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== "z") return;
      if ((event.target as HTMLElement).closest("input, textarea, [contenteditable=true]")) return;
      event.preventDefault(); event.stopPropagation(); move(event.shiftKey ? "redo" : "undo");
    }}>
    {inline ? content : <>
      <div className="dv-content qk-scrollbars">{content}</div>
      <footer className="dv-footer">
        <small>{!data ? t.sourceRetained : t.summary(data.records.length,data.fields.length)}</small>
        <span className="dv-spacer"/>
        {props.onCancel && <QuireButton variant="text" disabled={pending} onClick={props.onCancel}>
          {props.readOnly ? t.close : t.cancel}
        </QuireButton>}
        {!props.readOnly && <QuireButton variant="solid" color="primary" busy={pending} disabled={locked || !data} onClick={() => {
          const save = draft!.prepare();
          void run(() => props.onApply({ ...save, value: { ...save.value, defaultViewId: view.id } }));
        }}>{t.apply}</QuireButton>}
      </footer>
    </>}
  </section>;
}

/** @param props - Mapped inline source. @returns Inline editor using host history. */
export function DataViewInline(props: DataViewInlineProps) { return <Workspace {...props} />; }
/** @param props - Immutable initial embed. @returns Authoring workspace with isolated draft history. */
export function DataViewWorkspace(props: DataViewWorkspaceProps) { return <Workspace {...props} />; }
