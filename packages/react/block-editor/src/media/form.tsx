import { useId, useRef, useState, type ComponentRef } from "react";
import { applyBlockMedia, blockMediaDimension, blockMediaDraft, blockMediaTitle, restoreBlockEditorFocus, type BlockMediaTask } from "@quirekit/block-editor/controls";
import { EditorToolDialog } from "@quirekit/editor-ui-react";
import { QuireButton, QuireCheckbox, QuireField, QuireImageCropper, QuireInput, QuireInputNumber, useQuireKitLocale } from "@quirekit/ui-react";
import { useBlockCopy } from "../workspace/copy";
import type { Editor } from "@quirekit/core-react";

/** @param props - One immutable media target. @returns Local inputs backed by the shared document command. */
export function MediaForm({editor, source, close}: {editor: Editor; source: BlockMediaTask; close: () => void}) {
  const formId = useId();
  const locale = useQuireKitLocale(), t = useBlockCopy();
  const {task,maximumWidth} = source;
  const cropper = useRef<ComponentRef<typeof QuireImageCropper>>(null);
  const [draft,setDraft] = useState(() => blockMediaDraft(source));
  const [error,setError] = useState("");
  const key = task === "caption" ? "caption" : task === "link" ? "href" : "alt";
  /** No mutation occurs until the mapped source and all fields are valid. */
  function apply() {
    const message = applyBlockMedia(editor,source,draft,cropper.current?.getCrop());
    if (message === null) return;
    if (message) { setError(t(message,{max:Math.floor(maximumWidth)})); return; }
    close();
    restoreBlockEditorFocus(editor);
  }
  return <EditorToolDialog show locale={locale} title={t(blockMediaTitle(task))} error={error} onClose={close} restoreFocus={false}
    size={task === "crop" ? "large" : "mini"} {...task !== "crop" && {height:"auto"}}
    footer={<>
      <QuireButton variant="text" onClick={close}>{t("取消")}</QuireButton>
      <QuireButton variant="solid" color="primary" {...task === "crop" ? {onClick:apply} : {type:"submit" as const,form:formId}}>{t("应用")}</QuireButton>
    </>}>
    {task === "crop"
      ? <QuireImageCropper ref={cropper} value={draft.crop} onValueChange={crop => setDraft(previous => ({...previous,crop}))} src={source.src} alt={draft.alt || t("图片")}/>
      : <form id={formId} className="qk-layout-panel" onSubmit={event => {event.preventDefault();apply();}}>
        {task === "size" ? <>
          <QuireField label={t("宽度（px）")}>
            <QuireInputNumber label={t("图片宽度")} min={32} max={maximumWidth} value={draft.width}
              onValueChange={value => setDraft(blockMediaDimension(source,draft,"width",value))}/>
          </QuireField>
          <QuireField label={t("高度（px）")}>
            <QuireInputNumber label={t("图片高度")} min={24} max={4000} value={draft.height}
              onValueChange={value => setDraft(blockMediaDimension(source,draft,"height",value))}/>
          </QuireField>
          <QuireCheckbox label={t("锁定纵横比")} checked={draft.lockAspectRatio}
            onCheckedChange={checked => setDraft({...draft,lockAspectRatio:checked === true})}>{t("锁定纵横比")}</QuireCheckbox>
        </> : <QuireField label={t(key === "caption" ? "题注" : key === "href" ? "链接地址" : "替代文本")}>
          <QuireInput width="100%" aria-label={t(key === "alt" ? "替代文本" : blockMediaTitle(task))} value={draft[key]}
            {...key === "href" && {placeholder:"https://example.com"}} onValueChange={value => setDraft({...draft,[key]:value})}/>
        </QuireField>}
      </form>}
  </EditorToolDialog>;
}
