import { useEffect, useState, useSyncExternalStore } from "react";
import { useMsfeState } from "@quirekit/msfe-react";
import { QuireButton, QuireCollapsible } from "@quirekit/ui-react";
import { createMdFileReview, downloadMdArtifact, getMdCommentsBridge, mdFileClasses as classes, mdFilePresentation, restoreMdInput,
  type MdFileConversion, type MdImportAction } from "@quirekit/md-editor/controls";
import { useMdControls } from "../controls/context";
import { Surface } from "../toolbar/surface";
import { ImportSource } from "./source";

/** @param props - Captured source and converter, and host navigation. @returns A review surface for import or export. */
export function FileDialog({ task, close: dismiss, template }: {
  task: Omit<MdFileConversion, "signal">; close: () => void; template: (() => void) | undefined;
}) {
  const { editor, text, locale } = useMdControls();
  const { intent, converter } = task;
  const [review] = useState(() => createMdFileReview(intent.mode)), [notice, setNotice] = useState("");
  const { importing, word } = review;
  const draft = useSyncExternalStore(review.subscribe, review.read, review.read);
  const presentation = mdFilePresentation(intent, locale, draft);
  const invalid = useMsfeState(importing ? editor : null, { select: state => state.readOnly || !intent.anchor?.target() });
  const blocked = presentation.blocked || invalid;
  const reviewMarks = importing && !word && draft.body.includes("{>>") && editor && getMdCommentsBridge(editor)?.importsReview();

  useEffect(() => {
    if (!importing) void review.load(task);
    return review.cancel;
  }, [task, importing, review]);
  useEffect(() => {
    let active = true;
    const provider = intent.exporter ?? (word ? converter : undefined);
    void provider?.notice?.(locale).then(value => { if (active) setNotice(value ?? ""); }, () => {});
    return () => { active = false; };
  }, [intent.exporter, converter, locale, word]);

  /** End the file draft and restore the canonical editor's focus. */
  function close() {
    review.cancel();
    dismiss();
    if (editor) restoreMdInput(editor);
  }
  /** @param action - Explicit whole-source replacement or append. @returns Completion after commit. */
  async function apply(action: MdImportAction): Promise<void> {
    if (editor && !blocked && await review.apply(editor, intent, action)) close();
  }
  /** Download the already reviewed snapshot without mutating the editor. */
  function download() {
    if (editor && downloadMdArtifact(editor, draft, presentation)) close();
  }
  return <Surface size="large" close={close} title={presentation.title} error={invalid ? text.importConflict : presentation.error} footer={<>
    <QuireButton variant="text" onClick={close}>{text.cancel}</QuireButton>
    {importing ? <>
      <QuireButton disabled={blocked} onClick={() => apply("replace")}>{text.replaceDocument}</QuireButton>
      <QuireButton color="primary" disabled={blocked} onClick={() => apply("append")}>{text.appendDocument}</QuireButton>
    </> : <>
      {presentation.error && <QuireButton variant="text" onClick={() => review.load(task)}>{text.wordRetry}</QuireButton>}
      <QuireButton color="primary" disabled={!draft.ready || draft.busy} onClick={download}>{presentation.download}</QuireButton>
    </>}
  </>}>
    <div className={classes.body} aria-busy={draft.busy}>
      <p className={classes.hint}>{presentation.hint}</p>
      {notice && <p className={classes.notice} data-md-file-notice>{notice}</p>}
      {!importing && <div className={classes.template}><p>{text.exportStyle}：{presentation.template}</p>
        {template && <QuireButton size="xs" variant="text" onClick={template}>{text.changeExportStyle}</QuireButton>}
      </div>}
      {importing && <ImportSource word={word} disabled={draft.busy || !draft.ready} body={draft.body} update={review.edit} choose={file => review.load(task, file)} />}
      {reviewMarks && <p role="status">{text.criticMarkupFound}</p>}
      {draft.busy ? <p role="status" className={classes.hint}>{presentation.converting}</p>
        : word && (draft.ready || !!draft.diagnostics.length) && <div className={classes.summary} role="status">
          <p>{presentation.summary}{presentation.pages && <><span className={classes.divider}> · </span>{presentation.pages}</>}</p>
          {!!draft.diagnostics.length && <QuireCollapsible title={text.wordReportDetails} variant="outline" size="sm">
            <ul className={classes.diagnostics}>{presentation.report.map((entry, i) => <li key={i}>{entry}</li>)}</ul>
          </QuireCollapsible>}
        </div>}
    </div>
  </Surface>;
}
