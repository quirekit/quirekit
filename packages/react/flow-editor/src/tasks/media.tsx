import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore, type ComponentRef } from "react";
import { QuireButton, QuireCheckbox, QuireColorPicker, QuireDialogContent, QuireField, QuireFileUpload,
  QuireIcon, QuireImageCropper, QuireInput, QuireSegmented } from "@quirekit/ui-react";
import { flowchartImagePlacement } from "@quirekit/flowchart";
import { applyFlowMedia, captureFlowMedia, createFlowMediaDraft, flowEditorFailure, flowEditorText, flowMediaIcons } from "@quirekit/flow-editor/controls";
import type { PanelProps } from "../workspace/types";

/** @param props - Live graph and task. @returns A source-bound chooser or its capture failure. */
export function Media(props: PanelProps) {
  const { task, scope, close } = props;
  const [request, setRequest] = useState<Awaited<ReturnType<typeof captureFlowMedia>>>();
  const [failure, fail] = useState<Error>();
  const owner = scope.engine;
  useEffect(() => {
    if (!owner) return;
    let live = true;
    // Freeze the version when opening. Later edits must invalidate this request
    // rather than silently retarget the draft to a different selected node.
    void captureFlowMedia(owner, scope.revision, task === "media-icons" ? "icons" : "upload", task === "media-edit")
      .then(value => { if (live) setRequest(value); })
      .catch(reason => { if (live) fail(reason instanceof Error ? reason : new Error(String(reason))); });
    return () => { live = false; };
  }, [owner, task]);
  if (failure) return <QuireDialogContent title={flowEditorText(scope.locale, "编辑图片")}
    errorText={flowEditorFailure(scope.locale, failure)} footer={<QuireButton onClick={close}>{flowEditorText(scope.locale, "取消")}</QuireButton>}/>;
  return request && request.owner === owner ? <Chooser {...props} request={request}/> : null;
}

/** @param props - Captured node and current owner. @returns Shared image draft with native file and cropping controls. */
function Chooser({ scope, close, request }: PanelProps & { request: Awaited<ReturnType<typeof captureFlowMedia>> }) {
  const [model] = useState(() => createFlowMediaDraft(request, scope.theme.scheme === "dark"));
  const state = useSyncExternalStore(model.subscribe, model.read, model.read);
  const { tab, file, icon, color, busy, fit, locked, alt, crop, cropping } = state;
  const { image: draft, frame, disabled } = model.project(state);
  const node = request.node;
  const cropper = useRef<ComponentRef<typeof QuireImageCropper>>(null);
  const upload = useRef<HTMLDivElement>(null);
  const t = flowEditorText.bind(null, scope.locale), clip = useId();
  const icons = useMemo(() => flowMediaIcons(scope.locale, color), [scope.locale, color]);
  const placement = draft && flowchartImagePlacement(draft, frame.width, frame.height);

  /** Commit once through the captured graph target, preserving the draft on failure. */
  function save(): void {
    if (!scope.engine || scope.locked) return;
    if (model.finish(cropper.current?.getCrop()?.crop, image => applyFlowMedia(request, scope.engine ?? undefined, scope.revision, image))) {
      close();
      scope.engine.focus();
    }
  }
  return <QuireDialogContent title={t(node ? "编辑图片" : "插入图片与图标")} description={t("图片随图表保存，支持 PNG、JPEG、WebP 和静态 SVG。")}
    size="large" errorText={flowEditorFailure(scope.locale, state.error)} footer={<><QuireButton variant="outline" onClick={close}>{t("取消")}</QuireButton>
      <QuireButton variant="solid" color="primary" disabled={disabled || scope.locked} onClick={save}>{t(node ? "应用图片" : "插入图片")}</QuireButton></>}>
    <div className="qk-flow-media qk-layout-section" onCompositionStart={() => model.edit({ composing:true })}
      onCompositionEnd={() => model.edit({ composing:false })}>
      {cropping && draft ? <div className="qk-flow-media__crop">
        <QuireImageCropper ref={cropper} src={draft.dataUrl} alt={alt} height={320} value={crop}
          onValueChange={value => model.edit({ crop:value })} onReady={model.ready} onError={model.failed}/>
        <QuireButton variant="outline" leading={<QuireIcon name="check" />} disabled={!state.cropReady}
          onClick={() => model.finish(cropper.current?.getCrop()?.crop)}>{t("完成裁剪")}</QuireButton>
        <p>{t("只调整可见范围，原图保留在图表中。")}</p>
      </div> : <div className="qk-flow-media__chooser">
        <QuireSegmented className="justify-self-start" value={tab} onValueChange={value => value && model.edit({tab:value})} label={t("图片来源")} disabled={busy}
          items={[{ value: "upload", label: t("上传图片") }, { value: "icons", label: t("常用图标") }]} />
        {tab === "upload" ? <div ref={upload} className="qk-flow-media__upload qk-layout-form">
          <QuireFileUpload label={t("选择图片文件")} description={t("拖放图片到这里，或点击选择")} hint={t("单个文件最多 8 MB；图片内容与尺寸会在导入时检查。")}
            value={file ? [file] : []} accept={model.sources} invalid={!!state.error} maxFileSize={8e6} disabled={busy}
            onFileChange={({acceptedFiles}) => { if (upload.current) void model.upload(acceptedFiles[0], upload.current.ownerDocument); }}/>
          {busy && <span role="status">{t("正在读取图片…")}</span>}</div>
          : <div className="qk-flow-media__icons qk-layout-stack" role="group" aria-label={t("常用图标")}>
            {icons.map(({ id, src, label }) => <QuireButton key={id} className="qk-flow-media__icon-button" variant="ghost"
              aria-label={label} aria-pressed={icon === id} onClick={() => model.choose(id, label)}>
              <span className="qk-flow-media__icon qk-layout-stack"><img src={src} alt="" /><span>{label}</span></span></QuireButton>)}</div>}
      </div>}
      <div className="qk-flow-media__details">
        <div className="qk-flow-media__preview">{draft && frame && placement ? <svg viewBox={"0 0 " + frame.width + " " + frame.height} role="img" aria-label={draft.alt}>
          <defs><clipPath id={clip}><rect {...placement.clip} /></clipPath></defs>
          <g clipPath={"url(#" + clip + ")"}><image href={draft.dataUrl} x={placement.x} y={placement.y} width={placement.width} height={placement.height} preserveAspectRatio="none" /></g>
        </svg> : <span>{t("选择图片或图标")}</span>}</div>
        {draft && !cropping && <QuireButton variant="outline" leading={<QuireIcon name="crop" />} disabled={busy} onClick={model.crop}>{t("裁剪图片…")}</QuireButton>}
        {draft && <><QuireSegmented value={fit} equal label={t("图框适应方式")} items={[{ value: "contain", label: t("完整显示") }, { value: "cover", label: t("填满图框") }]}
          onValueChange={value => model.edit({ fit:value === "cover" ? "cover" : "contain" })} disabled={busy} />
          <QuireCheckbox checked={locked} onCheckedChange={value => model.edit({ locked:value === true })} label={t("锁定缩放比例")} description={t("拖动调整尺寸时保留图框比例。")} disabled={busy} /></>}
        <QuireField label={t("图片说明")} width="100%">{({ controlProps }) => <QuireInput {...controlProps} value={alt} onValueChange={value => model.edit({alt:value})} maxLength={200} width="100%" />}</QuireField>
        {icon && <QuireColorPicker value={color} onCommit={value => model.edit({color:value})} label={t("图标颜色")} showAlpha={false} allowReset={false} />}
      </div>
    </div>
  </QuireDialogContent>;
}
