import { useEffect, useMemo, useRef, useState } from "react";
import type { VersionContent } from "@quirekit/edit-history";
import { mdVersionPatch, readMdVersion, restoreMdVersion, type MdVersionRefusal } from "@quirekit/md-editor/controls";
import { QuireButton, QuireClipboard, QuireDialogContent, QuireDialogRoot, QuireDiffViewer, QuireSegmented } from "@quirekit/ui-react";
import { MdEditor } from "../editor";
import type { VersionPreviewProps } from "./types";

/** @param props - Snapshot identity and host operations. @returns The read-only Markdown workspace and its comparison. */
export function VersionPreview({ record, owner, view, locale, source, versions, documentId, controller, close, restored }: VersionPreviewProps) {
  const [current] = useState(() => source?.());
  const [content, setContent] = useState<VersionContent>();
  const [refusal, setRefusal] = useState<MdVersionRefusal>();
  const [tab, select] = useState("preview");
  const [busy, setBusy] = useState(false);
  const session = useRef<AbortController | null>(null);
  const { text } = view, title = view.title(record);

  useEffect(() => {
    const job = new AbortController();
    session.current = job;
    void readMdVersion(versions, documentId, record.id).then(found => {
      if (job.signal.aborted) return;
      if (typeof found === "string") setRefusal(found);
      else setContent(found.content);
    }, () => { if (!job.signal.aborted) setRefusal("missing"); });
    return () => { job.abort(); };
  }, [versions, documentId, record.id]);

  // Only compute the line diff after the reader requests it, using the snapshot captured at opening.
  const compare = (tab === "compare" && current !== undefined);
  const patch = useMemo(() => compare && content && current !== undefined ? mdVersionPatch(current, content.value) : "", [compare, current, content]);

  /** @returns Completion once the editor has accepted or refused restoration. */
  async function restore() {
    const active = controller(), job = session.current;
    if (!active || !content || busy || !job || job.signal.aborted) return;
    setBusy(true);
    setRefusal(undefined);
    const failure = await restoreMdVersion(() => active.restore(record.id));
    if (job.signal.aborted) return;
    setBusy(false);
    if (failure) setRefusal(failure);
    else restored();
  }
  const footer = <>
    <QuireButton variant="ghost" onClick={close}>{text.close}</QuireButton>
    <QuireClipboard mode="icon" value={content?.value ?? ""} ownerDocument={owner.ownerDocument}
      renderControl={({ copy, copying, disabled, describedBy, copied }) => <QuireButton variant="ghost" disabled={disabled}
        aria-disabled={copying || undefined} aria-describedby={describedBy} onClick={copy}>{copied ? text.copied : text.copy}</QuireButton>}/>
    {controller() && <QuireButton variant="solid" disabled={!content} busy={busy} onClick={restore}>{text.restore}</QuireButton>}
  </>;
  return <QuireDialogRoot open restoreFocus={false} closeOnInteractOutside={false} onOpenChange={next => { if (!next) close(); }}>
    <QuireDialogContent title={title} size="large" errorText={refusal ? text.refused[refusal] : ""} footer={footer} data-qk-not-prose="">
      <div className="md-version-preview qk-layout-section" data-md-version-preview="">
        {current !== undefined && <QuireSegmented value={tab} onValueChange={value => { if (value) select(value); }} items={view.tabs} label={title} size="sm"/>}
        {!content && !refusal && <p className="md-version-preview__note qk-layout-caption">{text.loading}</p>}
        {content && (compare ? <>
          <p className="md-version-preview__note qk-layout-caption">{patch ? text.compareHint : text.same}</p>
          {patch && <QuireDiffViewer patch={patch} label={text.compare} defaultView="diff" maxHeight={480}/>}
        </> : <div className="md-version-preview__document">
          <MdEditor markdown={content.value} locale={locale} readOnly toolbar={false} viewControls={false}
            blockControls={false} slashMenu={false} comments={false} layout="embedded"/>
        </div>)}
        {content && controller() && <p className="md-version-preview__note qk-layout-caption">{text.restoreHint}</p>}
      </div>
    </QuireDialogContent>
  </QuireDialogRoot>;
}
