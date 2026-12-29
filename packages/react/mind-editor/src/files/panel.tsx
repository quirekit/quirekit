import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { QuireButton, QuireIcon, QuireIconButton, QuirePresetGallery } from "@quirekit/ui-react";
import { createMindEditorPreviewRenderer, createMindFileSession, initialMindFileState, mindEditorSheetItems, mindFileLocked } from "@quirekit/mind-editor/controls";
import type { MindPanelProps } from "../types";
import { MindFeedback } from "./feedback";
import { MindGallery } from "./gallery";
import { MindPreview } from "./preview";

/** @param props - A single template gallery or a single file import. @returns The file task with one panel-owned preview queue. */
export function Files(props: MindPanelProps) {
  const {file,engine,theme,t,locale,state} = props;
  const latest = useRef(props), panel = useRef<HTMLElement>(null), canvases = useRef<HTMLElement>(null);
  const [status,update] = useState(initialMindFileState);
  const [selected,select] = useState<string | null>(null);
  const [renderer,setRenderer] = useState<ReturnType<typeof createMindEditorPreviewRenderer>>();
  const session = useRef<ReturnType<typeof createMindFileSession> | null>(null);
  const {applying,reading,message,pending} = status;
  const disabled = mindFileLocked(state) || applying || reading;
  const items = useMemo(() => mindEditorSheetItems(pending,t),[pending,t]);
  useLayoutEffect(() => { latest.current = props; });
  useLayoutEffect(() => {
    const owner = createMindEditorPreviewRenderer();
    const interaction = createMindFileSession({
      get editor() { return latest.current.engine; },
      get locale() { return latest.current.locale; },
      close(report) { latest.current.finishFile(report); }
    },update);
    session.current = interaction;
    setRenderer(owner);
    update(initialMindFileState());
    select(null);
    panel.current?.focus({preventScroll:true});
    if (file) void interaction.open(file);
    return () => { session.current = null; interaction.dispose(); owner.dispose(); };
  },[engine,file]);
  useLayoutEffect(() => { canvases.current?.focus({preventScroll:true}); },[pending]);
  const close = () => session.current?.close();
  return <aside ref={panel} className={"qk-mind-editor__files" + (selected ? " qk-mind-editor__files--preview" : "")}
    aria-label={t("files")} tabIndex={-1} onKeyDown={event => { event.stopPropagation(); session.current?.keydown(event.nativeEvent); }}>
    <header className="qk-mind-editor__files-header"><strong>{file ? t("importTitle") : t("files")}</strong>
      {(reading || applying) && <span className="qk-mind-editor__outline-note">{reading ? t("readingFile") : t("loading")}</span>}
      <QuireIconButton inline className="qk-panel-close" label={t("closeFiles")} disabled={applying} onClick={close}><QuireIcon name="close"/></QuireIconButton>
    </header>
    <MindFeedback t={t} message={message} title={t("importFailed")} close={() => session.current?.dismissError()}
      finalFocusEl={() => panel.current?.querySelector<HTMLElement>("button:not(:disabled)") ?? null}/>
    <div className="qk-mind-editor__files-body">
      {pending && renderer && <section ref={canvases} className="qk-mind-editor__gallery qk-mind-editor__file-sheets" aria-label={t("chooseCanvas")} tabIndex={-1}>
        <div className="qk-mind-editor__file-detail-heading"><strong className="qk-mind-editor__file-name">{pending.name}</strong>
          <QuireButton size="sm" variant="ghost" disabled={applying} onClick={close}>{t("cancelImport")}</QuireButton></div>
        <p className="qk-mind-editor__outline-note">{t("sheetCount",{count:pending.sheets.length})}</p>
        <div className="qk-mind-editor__gallery-scroll">
          <QuirePresetGallery label={t("chooseCanvas")} hideLabel items={items} disabled={disabled} minItemWidth="165px" maxHeight="none"
            reserveColumns onSelect={value => void session.current?.chooseSheet(Number(value))}
            renderPreview={({item}) => <MindPreview t={t} locale={locale} document={pending.sheets[Number(item.value)]!.document}
              renderer={renderer} theme={theme}/>}/>
        </div>
      </section>}
      {!file && renderer && <MindGallery t={t} locale={locale} renderer={renderer} theme={theme} disabled={disabled} applying={applying}
        selected={selected} select={select} apply={document => void session.current?.apply(document)}/>}
    </div>
  </aside>;
}
