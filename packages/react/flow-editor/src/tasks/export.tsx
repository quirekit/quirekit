import { useMemo, useState } from "react";
import { QuireButton, QuireColorPicker, QuireDialogContent, QuireField, QuireInputNumber, QuireSegmented } from "@quirekit/ui-react";
import { downloadFlowImage, flowImageBackground, flowImageControls, flowImageOutput, flowEditorText } from "@quirekit/flow-editor/controls";
import type { PanelProps } from "../workspace/types";
import { usePreview, useSvgUrl, useTask } from "./preview";

/** @param props - Independent export task. @returns Range, image format and resolution controls. */
export function Export({ scope, close, task }: PanelProps) {
  const t = flowEditorText.bind(null, scope.locale), [ids] = useState(scope.state!.selectedIds);
  const [format, setFormat] = useState(task.slice(7)), [range, setRange] = useState("all");
  const [mode, setMode] = useState("transparent"), [color, setColor] = useState("#FFFFFF"), [scale, setScale] = useState("2");
  const { source, busy, error, perform } = useTask(scope);
  const [draft, setDraft] = useState(color);
  const { snapshot, setMount, error: previewError, retry } = usePreview(source, scope.locale, scope.theme, range === "selection" ? ids : undefined);
  const controls = useMemo(() => flowImageControls(scope.locale, !!ids.length), [scope.locale, ids]);
  const output = flowImageOutput(snapshot, format, scale, scope.locale);
  const url = useSvgUrl(snapshot?.svg);
  const background = flowImageBackground(mode, color);
  /** @param signal - Cancel pending rasterization when dismissed. @returns Completion of the selected format. */
  async function download(signal: AbortSignal): Promise<void> {
    if (!snapshot || !output.valid) return;
    await downloadFlowImage(snapshot, format, scale, background, scope.locale, signal);
    close();
  }
  return <QuireDialogContent title={t("导出图片")} description={t("选择导出范围、背景和清晰度。")} size="large" className="qk-flow-export"
    errorText={error || previewError} busy={busy} footer={<>
      {previewError && !snapshot && <QuireButton variant="ghost" onClick={retry}>{t("重新生成预览")}</QuireButton>}
      <QuireButton variant="outline" onClick={close}>{t("取消")}</QuireButton>
      <QuireButton variant="solid" color="primary" disabled={busy || !snapshot || !output.valid} onClick={() => perform(download)}>{t("下载图片")}</QuireButton></>}>
    <div className="qk-flow-export__body qk-layout-section">
      <div className={"qk-flow-export__preview" + (background ? "" : " qk-flow-export__preview--transparent")} style={{ backgroundColor: background }}>
        {url ? <img src={url} alt={t("导出图片预览")} /> : <span>{t(previewError ? "预览暂不可用" : "生成预览…")}</span>}
      </div>
      <div className="qk-flow-export__settings qk-layout-panel">
        <QuireField label={t("文件格式")}><QuireSegmented disabled={busy} label={t("文件格式")} value={format} onValueChange={value => value && setFormat(value)}
          items={controls.formats} /></QuireField>
        <QuireField label={t("导出范围")}><QuireSegmented disabled={busy} label={t("导出范围")} value={range} onValueChange={value => value && setRange(value)}
          items={controls.areas} /></QuireField>
        <QuireField label={t("背景")}><QuireSegmented disabled={busy} label={t("图片背景")} value={mode} onValueChange={value => value && setMode(value)}
          items={controls.backgrounds} /></QuireField>
        {background && <QuireColorPicker label={t("导出背景色")} value={draft} disabled={busy} onValueChange={setDraft}
          onOpenChange={open => { if (!open) setColor(draft); }} onCommit={setColor} showAlpha={false} allowReset={false} />}
        {format === "png" && <QuireField label={t("清晰度")} invalid={!output.valid} errorText={t("请输入大于 0 且不超过 8 的倍率")} meta={t("倍")}>
          <QuireInputNumber disabled={busy} label={t("导出倍率")} value={scale} onValueChange={setScale} min={0.1} max={8} step={0.5} clampValueOnBlur={false} width="100%" /></QuireField>}
        {snapshot && <output aria-label={t("输出尺寸")}>{output.size}</output>}
        <p role={output.limited ? "status" : undefined}>{output.description}</p>
      </div>
    </div>
    <div ref={setMount} className="qk-flow-export__renderer" aria-hidden="true" inert />
  </QuireDialogContent>;
}
