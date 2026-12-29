import { useMemo, useState } from "react";
import { QuireButton, QuireDialogContent, QuireField, QuireInputNumber, QuirePagination, QuireSegmented } from "@quirekit/ui-react";
import { defaultFlowchartPageSettings, readFlowchartPageSettings, planFlowchartPages, type FlowchartDocument } from "@quirekit/flowchart";
import { createFlowPrintDocument, downloadFlowBlob, downloadFlowPdf, flowEditorText, flowPrintBounds, flowPrintPageSvg, printFlowDocument } from "@quirekit/flow-editor/controls";
import type { PanelProps } from "../workspace/types";
import { usePreview, useSvgUrl, useTask } from "./preview";

/** @param props - Captured source and task guards. @returns Paged preview with print controls. */
export function Pages({ scope, close }: PanelProps) {
  const { source, error, busy, perform } = useTask(scope);
  const t = flowEditorText.bind(null, scope.locale);
  const { snapshot, setMount, error: previewError } = usePreview(source, scope.locale);
  const [opening, initialize] = useState<FlowchartDocument>();
  const [settings, setSettings] = useState(defaultFlowchartPageSettings);
  const [scale, setScale] = useState("100"), [page, setPage] = useState(1);
  if (source && source !== opening) {
    const initial = source.page ?? defaultFlowchartPageSettings;
    initialize(source); setSettings(initial); setScale(String(initial.scale === "fit" ? 100 : initial.scale * 100));
  }
  const bounds = useMemo(() => snapshot && flowPrintBounds(snapshot, document), [snapshot]);
  const plan = useMemo(() => {
    if (!bounds) return;
    try { return planFlowchartPages(bounds, readFlowchartPageSettings(settings)); } catch { return; }
  }, [bounds, settings]);
  const current = Math.min(page, plan?.pages.length ?? 1), disabled = busy || !plan || !snapshot;
  const svg = useMemo(() => snapshot && plan ? flowPrintPageSvg(snapshot, plan, current - 1, document) : undefined, [snapshot, plan, current]);
  const url = useSvgUrl(svg);
  const paperRatio = plan ? plan.paperWidth / plan.paperHeight : 210 / 297, { margins } = settings;
  /** @param format - Explicit output target without modifying the graph. */
  function output(format: string): void {
    if (!snapshot || !plan) return;
    perform(async signal => {
      if (format === "pdf") return downloadFlowPdf(snapshot, settings, document, scope.locale, signal);
      const html = createFlowPrintDocument(snapshot, settings, document, t("流程图"));
      if (format === "html") downloadFlowBlob(new Blob([html], { type: "text/html;charset=utf-8" }), "html", scope.locale);
      else await printFlowDocument(document, html, signal);
    });
  }
  return <QuireDialogContent title={t("页面与打印")} description={t("设置纸张并预览分页，可直接下载 PDF 或打印。")} size="large" className="qk-flow-pages"
    errorText={error || previewError || (snapshot && !plan ? t("请输入有效页边距和 10%–400% 的比例") : "")} busy={busy}
    footer={<><QuireButton variant="ghost" onClick={close}>{t("关闭")}</QuireButton>
      <QuireButton variant="outline" disabled={disabled} onClick={() => output("html")}>{t("下载打印文件")}</QuireButton>
      <QuireButton variant="outline" disabled={disabled} onClick={() => output("print")}>{t("打印 / 保存 PDF")}</QuireButton>
      <QuireButton variant="outline" disabled={disabled} onClick={() => output("pdf")}>{t("下载 PDF")}</QuireButton>
      <QuireButton variant="solid" color="primary" disabled={disabled || scope.locked} onClick={() => scope.run(owner => { owner.setPage(settings, source); close(); })}>
        {t("保存页面设置")}</QuireButton></>}>
    <div className="qk-flow-pages__body">
      <div className="qk-flow-pages__preview">
        <div className="qk-flow-pages__paper" style={{ aspectRatio: String(paperRatio), width: "min(100%, calc(var(--qk-flow-page-preview-height) * " + paperRatio + "))" }}>
          {url && plan ? <div className="qk-flow-pages__content" style={{ left: margins.left / plan.paperWidth * 100 + "%", top: margins.top / plan.paperHeight * 100 + "%",
            width: (1 - (margins.left + margins.right) / plan.paperWidth) * 100 + "%", height: (1 - (margins.top + margins.bottom) / plan.paperHeight) * 100 + "%" }}>
            <img src={url} alt={t("打印页面预览")} /></div> : <span className="qk-flow-pages__placeholder">{t("生成预览…")}</span>}
        </div>
        <div className="qk-flow-pages__navigation"><QuirePagination size="sm" count={plan?.pages.length ?? 0} pageSize={1} page={current}
          onPageChange={setPage} layout={["previous", "range", "next"]} disabled={disabled} label={t("分页预览")} /></div>
      </div>
      <div className="qk-flow-pages__settings">
        <QuireField label={t("纸张")}><QuireSegmented label={t("纸张")} value={settings.paper} onValueChange={paper => setSettings({ ...settings, paper: paper === "A3" ? "A3" : "A4" })}
          items={[{ value: "A4", label: "A4" }, { value: "A3", label: "A3" }]} /></QuireField>
        <QuireField label={t("方向")}><QuireSegmented label={t("方向")} value={settings.orientation}
          onValueChange={value => setSettings({ ...settings, orientation: value === "portrait" ? "portrait" : "landscape" })}
          items={[{ value: "portrait", label: t("纵向") }, { value: "landscape", label: t("横向") }]} /></QuireField>
        <QuireField className="qk-flow-pages__scale-setting" label={t("打印比例")}><QuireSegmented label={t("打印比例")} value={settings.scale === "fit" ? "fit" : "fixed"}
          onValueChange={value => setSettings({ ...settings, scale: value === "fit" ? "fit" : Number(scale) / 100 })}
          items={[{ value: "fit", label: t("适合单页") }, { value: "fixed", label: t("固定比例") }]} /></QuireField>
        {settings.scale !== "fit" && <QuireField label={t("比例")} meta="%"><QuireInputNumber label={t("比例")} value={scale} min={10} max={400} step={10}
          onValueChange={value => { setScale(value); setSettings({ ...settings, scale: Number(value) / 100 }); }} /></QuireField>}
        <div className="qk-flow-pages__margins">{([["top", "上边距"], ["right", "右边距"], ["bottom", "下边距"], ["left", "左边距"]] as const).map(([key, caption]) =>
          <QuireField key={key} label={t(caption)} meta="mm"><QuireInputNumber label={t(caption)} width="100%" min={0} max={80} step={1} value={Number.isFinite(margins[key]) ? String(margins[key]) : ""}
            onValueChange={value => setSettings({ ...settings, margins: { ...margins, [key]: value.trim() ? Number(value) : NaN } })} /></QuireField>)}</div>
        {plan && <p className="qk-flow-pages__summary">{t("{columns} 列 × {rows} 行 · 实际比例 {scale}%", { columns: plan.columns, rows: plan.rows, scale: (plan.scale * 100).toFixed(1) })}</p>}
        <p>{t("虚线仅显示可打印区域。打印使用白色纸张，保留图形指定颜色。")}</p>
      </div>
    </div>
    <div ref={setMount} className="qk-flow-pages__renderer" aria-hidden="true" />
  </QuireDialogContent>;
}
