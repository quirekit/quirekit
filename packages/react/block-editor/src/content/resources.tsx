import { useLayoutEffect, useRef, useState } from "react";
import { blockResourceChoices, localizeBlockEntries, appendBlockResource, blockResourceAccept, blockResourceContent, blockResourceLabels, richContentOptions, webURL,
  type BlockResource } from "@quirekit/block-editor/controls";
import { EditorToolDialog } from "@quirekit/editor-ui-react";
import { QuireButton, QuireField, QuireFileUpload, QuireIcon, QuireIconButton, QuireInput, QuireSegmented, useQuireKitLocale } from "@quirekit/ui-react";
import { useBlockCopy } from "../workspace/copy";
import type { ContentForm } from "./types";

/** @param props - Captured attachment, media or gallery. @returns A cancellable draft independent of the document. */
export function Resources({editor, request, close, save, failure}: ContentForm) {
  const locale = useQuireKitLocale(), t = useBlockCopy();
  const {kind,node} = request, single = kind === "audio" || kind === "video", gallery = kind === "imageGallery";
  const accept = blockResourceAccept(kind), label = t(blockResourceLabels[kind]!);
  const [items,setItems] = useState<BlockResource[]>(() => [...node?.attrs.items ?? []]);
  const [files,setFiles] = useState<File[]>([]), [mode,setMode] = useState("file");
  const [caption,setCaption] = useState(String(node?.attrs.caption ?? "")), [columns,setColumns] = useState(String(node?.attrs.columns ?? 3));
  const [style,setStyle] = useState(node?.isInline ? "inline" : "card"), [error,setError] = useState("");
  const [url,setUrl] = useState(""), [name,setName] = useState("");
  const [busy,setBusy] = useState(false), [progress,setProgress] = useState(0);
  const task = useRef<AbortController | null>(null), origin = useRef(-1);
  useLayoutEffect(() => () => task.current?.abort(),[]);
  /** Add a remote source without triggering a fetch. */
  function add() {
    try {
      setItems(appendBlockResource(kind,items,url,name,label));
      setFiles([]); setUrl(""); setName(""); setError("");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "请输入完整的 http 或 https 文件地址"); }
  }
  /** @param from - Current file index. @param to - Final location. */
  function move(from: number,to: number) {
    if (busy || !gallery || !items[from] || !items[to]) return;
    const next = [...items];
    next.splice(to,0,next.splice(from,1)[0]!); setItems(next);
  }
  /** File persistence can complete after a target has been revoked. */
  async function submit() {
    if (busy) return;
    const current = task.current = new AbortController();
    setBusy(true); setProgress(0); setError("");
    try {
      const content = await blockResourceContent(editor,request,{items,files,caption,columns,inline:style==="inline"},current.signal,setProgress);
      if (content && !current.signal.aborted) save(content);
    } catch (reason) {
      if (!current.signal.aborted) setError(reason instanceof Error ? reason.message : "文件读取失败，请重试");
    } finally { if (!current.signal.aborted) setBusy(false); }
  }
  return <EditorToolDialog locale={locale} title={t("{action}{kind}",{action:t(node ? "编辑" : "插入"),kind:label})} show restoreFocus={false} error={t(failure || error)} onClose={close}
    footer={<><QuireButton variant="text" onClick={close}>{t("取消")}</QuireButton><QuireButton variant="solid" color="primary" disabled={busy || !items.length && !files.length}
      onClick={submit}>{t(busy ? "正在准备…" : node ? "保存" : "插入")}</QuireButton></>}>
    <div className="qk-rich-form">
      {!!items.length && <div className="qk-rich-resource-list" aria-label={t(gallery ? "图片顺序" : "已选文件")}>
        {items.map((item,index) => <div key={item.id} className="qk-rich-resource-row" draggable={gallery && !busy}
          onDragStart={event => {origin.current = index; event.dataTransfer.effectAllowed="move";event.dataTransfer.setData("text/plain",item.id);}}
          onDragOver={event => event.preventDefault()} onDragEnd={() => {origin.current = -1;}}
          onDrop={event => {event.preventDefault(); move(origin.current,index);}}>
          {gallery ? <><QuireIcon name="gripVertical"/><img src={item.src} alt={item.alt || item.name} draggable={false}/></>
            : <QuireIcon name={single ? kind === "audio" ? "headphones" : "video" : "paperclip"} size={24}/>}
          <QuireInput aria-label={t("文件名称 {index}",{index:index+1})} width="100%" disabled={busy} value={item.name}
            onValueChange={value => setItems(items.map(entry => entry === item ? {...item,name:value} : entry))}/>
          <div className="qk-rich-row-actions">{gallery && <>
            <QuireIconButton variant="ghost" label={t("前移图片 {index}",{index:index+1})} disabled={busy || !index}
              onClick={() => move(index,index-1)}><QuireIcon name="moveUp"/></QuireIconButton>
            <QuireIconButton variant="ghost" label={t("后移图片 {index}",{index:index+1})} disabled={busy || index===items.length-1}
              onClick={() => move(index,index+1)}><QuireIcon name="moveDown"/></QuireIconButton></>}
            <QuireIconButton variant="ghost" label={t("移除文件 {index}",{index:index+1})} disabled={busy}
              onClick={() => setItems(items.filter(entry => entry !== item))}><QuireIcon name="trash"/></QuireIconButton>
          </div>
        </div>)}
      </div>}
      <QuireSegmented label={t("文件来源")} value={mode} disabled={busy} onValueChange={next => next && setMode(next)}
        items={localizeBlockEntries(locale,blockResourceChoices.sources)}/>
      {mode === "file" ? <QuireFileUpload label={t(items.length ? single ? "替换文件" : "添加文件" : "选择文件")}
        value={files} onValueChange={setFiles} {...accept && {accept}} multiple={!single} maxFiles={single ? 1 : Math.max(0,24-items.length)}
        maxFileSize={richContentOptions(editor).maxFileSize} disabled={busy || !single && items.length>=24}/>
        : <div className="qk-rich-form"><QuireField label={t("文件地址")}>{({controlProps}) => <QuireInput {...controlProps} width="100%" type="url" value={url} onValueChange={setUrl} placeholder="https://" disabled={busy}/>}</QuireField>
          <QuireField label={t("文件名称")}>{({controlProps}) =>
            <QuireInput {...controlProps} width="100%" value={name} placeholder={t("可选，默认取链接中的文件名")} onValueChange={setName} disabled={busy}/>}</QuireField>
          <QuireButton variant="soft" disabled={busy || !webURL(url)} onClick={add}>{t(single && items.length ? "替换链接" : "添加链接")}</QuireButton></div>}
      {gallery && <QuireSegmented label={t("每行图片数")} disabled={busy} value={columns} onValueChange={next => next && setColumns(next)}
        items={localizeBlockEntries(locale,blockResourceChoices.columns)}/>}
      {kind === "attachment" && !node && <QuireSegmented label={t("附件展示方式")} value={style} onValueChange={next => next && setStyle(next)} disabled={busy}
        items={localizeBlockEntries(locale,blockResourceChoices.styles)}/>}
      <QuireField label={t("说明")}>{({controlProps}) =>
        <QuireInput {...controlProps} width="100%" value={caption} placeholder={t("可选")} onValueChange={setCaption} disabled={busy}/>}</QuireField>
      {busy && <p className="qk-rich-help" role="status">{t("正在准备文件")} {progress}%</p>}
    </div>
  </EditorToolDialog>;
}
