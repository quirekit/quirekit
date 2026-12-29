import { type RefObject, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { createDiagramWorkspace, type DiagramSourceEditor } from "@quirekit/text-diagram-editor/controls";
import { QuireActionMenu, QuireButton, QuireField, QuireFileIcon, QuireIcon, QuireIconButton, QuireInput, QuireSegmented,
  QuireSelect, useQuireKitLocale, useQuireNarrowLayout } from "@quirekit/ui-react";
import { EditorWorkspace } from "@quirekit/editor-ui-react";
import { DiagramSource } from "./source";
import type { TextDiagramEditorProps } from "./types";

/** @param props - Conditional host request. @returns The same draft, controls and source editor as the Vue adapter. */
export function TextDiagramEditor(props: TextDiagramEditorProps) {
  const source = useRef<DiagramSourceEditor>(null);
  return <EditorWorkspace label={props.request.document.title} locale={props.locale}>
    <DiagramWorkspace {...props} source={source}/>
  </EditorWorkspace>;
}

/** @param props - The host owns the source ref so its dialog can route Escape before dismissal.
 * @returns The common editor surface, mounted directly in the dialog body.
 */
export function DiagramWorkspace(props: TextDiagramEditorProps & { source: RefObject<DiagramSourceEditor | null> }) {
  const inherited = useQuireKitLocale(), locale = props.locale ?? inherited;
  const [root, setRoot] = useState<HTMLDivElement | null>(null);
  const compact = useQuireNarrowLayout(root);
  const [pane,setPane] = useState("source");
  const { request, languages, source } = props;
  const ownerDocument = props.ownerDocument ?? root?.ownerDocument;
  const session = useMemo(() => ownerDocument && createDiagramWorkspace({request, ownerDocument, locale, languages}),
    [request, ownerDocument]);
  useLayoutEffect(() => {
    if (props.onChange) return session?.subscribe(changed => { if (changed) props.onChange?.(); });
  }, [session, props.onChange]);
  const model = useSyncExternalStore(session?.subscribe ?? emptySubscribe, session?.read ?? empty, empty);
  useLayoutEffect(() => { session?.configure(locale,languages); }, [session,locale,languages]);
  useLayoutEffect(() => {
    setPane("source");
    return session?.mount();
  }, [session]);
  return <div ref={setRoot} data-qk-text-diagram-editor="" className={"qk-text-diagram-editor qk-scrollbars" + (compact ? " qk-text-diagram-editor--compact" : "")}
    onKeyDown={event => { if (event.key === "Escape") source.current?.handleEscape(event.nativeEvent); event.stopPropagation(); }}
    onCompositionStart={() => session?.edit({composing:true})} onCompositionEnd={() => session?.edit({composing:false})}>
    {model && session && renderContent(session,model)}
  </div>;

  /** @param session - Mounted controller. @param model - Current projection. @returns Control and preview panes. */
  function renderContent(session: ReturnType<typeof createDiagramWorkspace>, model: ReturnType<typeof session.read>) {
    const { t, exportReason, busy, sourceLimit } = model;
    return <>
      {compact && <div className="qk-text-diagram-editor__switch">
        <QuireSegmented label={t.title} value={pane} items={model.panes} onValueChange={value => value && setPane(value)}/>
        <QuireActionMenu title={t.export} actions={model.outputs} disabled={!!exportReason} presentation="bottom"
          onAction={event => void session.output(event.value === "svg" ? "svg" : "png")}
          trigger={<QuireIconButton label={t.export} disabled={!!exportReason} title={exportReason}><QuireIcon name="download"/></QuireIconButton>}/>
      </div>}
      <div className="qk-text-diagram-editor__content">
        {(!compact || pane === "source") && <div className="qk-text-diagram-editor__toolbar">
          <QuireSelect value={model.language} items={model.languages} label={t.language} disabled={busy}
            width={compact ? "100%" : "170px"} onValueChange={session.changeLanguage}/>
          <QuireSelect value={model.template} items={model.templateItems} label={t.template} disabled={busy}
            width={compact ? "100%" : "160px"} onValueChange={template => template && session.edit({template})}/>
          <QuireButton variant="outline" disabled={busy} onClick={session.applyTemplate}>{t.apply}</QuireButton>
          {!compact && <><span className="qk-text-diagram-editor__spacer"/>
            {model.outputs.map(item => <QuireButton key={item.value} variant="ghost" disabled={!!exportReason}
              aria-description={exportReason} title={exportReason} leading={<QuireFileIcon kind="image" size={16}/>}
              onClick={() => void session.output(item.value === "svg" ? "svg" : "png")}>{item.label}</QuireButton>)}
          </>}
        </div>}
        {props.titleEditable && <QuireField label={t.name} width="100%">{({controlProps}) =>
          <QuireInput {...controlProps} value={model.title} disabled={busy} maxLength={200} width="100%"
            onValueChange={title => session.edit({title})}/>}</QuireField>}
        <div className="qk-text-diagram-editor__panes qk-layout-panel">
          <div hidden={compact && pane !== "source"} className="qk-text-diagram-editor__source">
            <QuireField label={t.source} description={compact ? "" : t.sourceHint} invalid={sourceLimit} errorText={t.sourceLimit} width="100%"
              meta={<QuireButton size="sm" variant="text" disabled={busy} onClick={() => source.current?.search()}>{t.find}</QuireButton>}>
              {({controlProps}) => <DiagramSource ref={source} value={{source:model.source,language:model.language,locale,label:t.source,
                id:controlProps.id,describedBy:controlProps["aria-errormessage"] ?? controlProps["aria-describedby"],invalid:sourceLimit,disabled:busy}}
                onChange={source => session.edit({source})} onLimit={sourceLimit => session.edit({sourceLimit})}/>}
            </QuireField>
          </div>
          <section hidden={compact && pane !== "preview"} className="qk-text-diagram-editor__preview" aria-label={t.preview} aria-busy={model.pending}>
            {model.previewUrl ? <img alt={model.title || t.preview} src={model.previewUrl}/> : <p role="status">{model.status}</p>}
          </section>
        </div>
        {model.error && <div className="qk-text-diagram-editor__error" role="alert">{model.error}
          {model.detail && <pre>{model.detail}</pre>}
          <QuireButton variant="outline" disabled={busy} onClick={session.refresh}>{t.retry}</QuireButton>
        </div>}
      </div>
      <div className="qk-text-diagram-editor__footer">
        {!compact && <small>{t.local}</small>}<span className="qk-text-diagram-editor__spacer"/>
        <QuireButton variant="text" disabled={busy} onClick={() => { if (props.onCancel) props.onCancel(); else request.release(); }}>{t.cancel}</QuireButton>
        <QuireButton variant="solid" color="primary" disabled={!model.canSave} busy={busy}
          onClick={async () => { if (await session.output("save")) props.onSaved?.(); }}>{t.save}</QuireButton>
      </div>
    </>;
  }
}

/** @returns Empty server snapshot until the source has a document owner. */
function empty() { return undefined; }
/** @returns A no-op subscription for the initial mount. */
function emptySubscribe() { return empty; }
