import { useId, useRef, useState } from "react";
import { QuireButton, QuireField, QuireInput, QuireInputNumber, QuireSegmented, QuireSelect } from "@quirekit/ui-react";
import { editorSealTitle, initialEditorSealDraft, prepareSignature, prepareSeal, signatureFonts, signatureOptions } from "@quirekit/editor-ui/controls";
import { useSignaturePhoto } from "./photo";
import type { SealStroke } from "@quirekit/seal";
import { EditorToolDialog } from "../overlays/dialogs";
import { useEditorTask } from "../surface/task";
import { EditorSealForm } from "./form";
import { EditorSignaturePad } from "./pad";
import type { SealDialogProps } from "./types";

/** @param props - Item identity and open state. @returns A fresh draft on each opening. */
export function EditorSealCreateDialog(props:SealDialogProps) {
  return props.open ? <Draft key={props.kind+":"+props.item?.id} {...props} /> : null;
}

/** @param props - Durable save callback and appearance options. @returns Editable appearance with guarded asynchronous save. */
function Draft({kind,item,locale,fonts,popupAttributes,ownerDocument,saveItem,onOpenChange,onSaved}:SealDialogProps) {
  const zh=locale==="zh-CN", source=item?.source, seal=kind==="seal";
  const task=useEditorTask(item);
  const textId = useId();
  const [value,update] = useState(() => initialEditorSealDraft(locale,item));
  const choices=fonts ?? signatureFonts(zh);
  const [mode,setMode] = useState(source?.kind==="drawn" || source?.kind==="image" ? source.kind : "typed");
  const [name,setName] = useState(item?.name ?? "");
  const [text,setText] = useState(source?.kind==="typed" ? source.text : "");
  const [font,setFont] = useState(source?.kind==="typed" ? source.font : choices[0]?.family ?? "cursive");
  const [ink,setInk] = useState(source && "color" in source ? source.color : "#1f1f1f");
  const [width,setWidth] = useState(String(item?.size.width ?? 36));
  const [strokes,setStrokes] = useState<readonly SealStroke[]>(source?.kind==="drawn" ? source.strokes : []);
  const photo = useSignaturePhoto(item, ownerDocument, zh);
  const file = useRef<HTMLInputElement>(null);
  const options = signatureOptions(zh, choices, font);
  const save = () => task.run(async signal => {
    const doc = ownerDocument ?? document;
    const picture = mode === "image" ? photo.image : undefined;
    if (signal.aborted) return;
    const result = seal ? await prepareSeal(value.design,doc,zh) : {
      draft:await prepareSignature(mode==="drawn" ? {kind:"drawn",strokes,color:ink}
        : mode==="image" ? {kind:"image"} : {kind:"typed",text:text.trim(),font,color:ink},
        picture,name.trim() || text.trim() || (zh ? "我的签名" : "My signature"),Number(width),doc,zh),
      notice:""
    };
    if (signal.aborted) return;
    await saveItem(result.draft);
    if (!signal.aborted) {onSaved?.(result.draft,result.notice); onOpenChange(false);}
  });
  const title = editorSealTitle(kind,locale,!!item);
  const widthLabel = zh ? "宽度（毫米）" : "Width (mm)";
  const fontLabel = zh ? "字体" : "Font";
  const colorLabel = zh ? "颜色" : "Colour";
  const photoLabel = zh ? "选择签名照片" : "Choose a photo";
  const color = <QuireSelect width="100%" contentProps={{lang:locale,...popupAttributes}} label={colorLabel} value={ink} items={options.colors} disabled={task.busy}
    onValueChange={next => { if (next) setInk(next); }} />;
  return <EditorToolDialog {...popupAttributes && {popupAttributes}} show maskClosable locale={locale} title={title} busy={task.busy} error={task.error} onClose={() => onOpenChange(false)}
    footer={<>
      <QuireButton disabled={task.busy} variant="text" onClick={() => onOpenChange(false)}>{zh ? "取消" : "Cancel"}</QuireButton>
      <QuireButton disabled={task.busy || (mode === "image" && photo.busy)} busy={task.busy} color="primary" variant="solid" onClick={save}>{zh ? "保存" : "Save"}</QuireButton>
    </>}>
    <fieldset disabled={task.busy} className="qk-layout-reset qk-layout-stack">
      {seal ? <EditorSealForm {...popupAttributes && {popupAttributes}} locale={locale} value={value} onChange={update} /> : <div className="qk-editor-signature-create qk-layout-form">
        <QuireSegmented equal size="sm" label={zh ? "创建方式" : "Method"} disabled={task.busy} items={options.modes} value={mode}
          onValueChange={next => { if (next) setMode(next); }} />
        {mode === "typed" ? <>
          <label htmlFor={textId}>{zh ? "签名文字" : "Signature text"}</label>
          <QuireInput id={textId} width="100%" disabled={task.busy} data-field="signature-text" value={text} onValueChange={setText}/>
          <div className="qk-editor-signature-create__row qk-layout-field">
            <QuireSelect width="100%" contentProps={{lang:locale,...popupAttributes}} label={fontLabel} value={font} items={options.fonts} disabled={task.busy}
              onValueChange={family => { if (family) setFont(family); }} />
            {color}
          </div>
          <p className="qk-editor-signature-create__preview" style={{fontFamily:font,color:ink}}>{text || (zh ? "预览" : "Preview")}</p>
        </> : mode === "image" ? <>
          <QuireButton variant="outline" size="sm" disabled={task.busy} busy={photo.busy} onClick={() => file.current?.click()}>{photoLabel}</QuireButton>
          <input ref={file} type="file" accept="image/png,image/jpeg" hidden aria-label={photoLabel} onChange={event => {
            const field = event.currentTarget;
            void photo.choose(field.files?.[0]);
            field.value = "";
          }} />
          {photo.url && <img className="qk-editor-signature-create__image" src={photo.url} alt="" />}
          <p className="qk-editor-signature-create__note">{zh ? "浅色背景会自动去除。" : "A light background is removed."}</p>
          {photo.error && <p role="alert">{photo.error}</p>}
        </> : <>
          <EditorSignaturePad value={strokes} color={ink} label={zh ? "签名书写区" : "Signature pad"} disabled={task.busy} onChange={setStrokes} />
          <div className="qk-editor-signature-create__row qk-layout-field">
            {color}
            <QuireButton variant="outline" size="sm" disabled={task.busy || !strokes.length} onClick={() => setStrokes([])}>{zh ? "清除" : "Clear"}</QuireButton>
          </div>
        </>}
        <div className="qk-editor-signature-create__row qk-layout-field">
          <QuireField label={zh ? "名称" : "Name"}>{({controlProps}) =>
            <QuireInput {...controlProps} width="100%" disabled={task.busy} data-field="signature-name" value={name} onValueChange={setName} />}</QuireField>
          <QuireField label={widthLabel}>{({controlProps}) =>
            <QuireInputNumber {...controlProps} disabled={task.busy} label={widthLabel} value={width} min={1} onValueChange={setWidth} />}</QuireField>
        </div>
      </div>}
    </fieldset>
  </EditorToolDialog>;
}
