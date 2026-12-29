import { useEffect, useState } from "react";
import { QuireButton, QuireDialogContent, QuireEmptyState, QuireIcon, QuireInput, QuirePresetGallery, QuireSelect } from "@quirekit/ui-react";
import { filterFlowTemplates, flowEditorText, flowTemplateCategories, renderFlowTemplates } from "@quirekit/flow-editor/controls";
import type { PanelProps } from "../workspace/types";

/** @param props - Canonical gallery filters and temporary renderer. @returns User-confirmed template replacement. */
export function Templates({ scope: { locale, theme, locked, execute }, close }: PanelProps) {
  const t = flowEditorText.bind(null, locale);
  const [mount, setMount] = useState<HTMLDivElement | null>(null);
  const [query, setQuery] = useState(""), [category, setCategory] = useState("all"), [selected, select] = useState("blank");
  const [enlarged, enlarge] = useState(false), [urls, setUrls] = useState<Record<string, string>>({});
  const [failed, fail] = useState(false), [generation, retry] = useState(0);
  const entries = filterFlowTemplates(locale, category, query);
  const choice = entries.find(entry => entry.id === selected) ?? entries[0];
  useEffect(() => {
    if (!mount) return;
    const controller = new AbortController(), resources: string[] = [];
    setUrls({}); fail(false);
    void renderFlowTemplates(mount, theme, locale, controller.signal, (key, url) => {
      resources.push(url); setUrls(current => ({ ...current, [key]: url }));
    }).catch(() => { if (!controller.signal.aborted) fail(true); });
    return () => { controller.abort(); resources.forEach(url => URL.revokeObjectURL(url)); };
  }, [mount, theme, locale, generation]);
  /** Only the visible selection may replace the current graph. */
  function apply(): void { if (choice && !locked) { execute("template-" + choice.id); close(); } }
  return <QuireDialogContent title={t("选择图表模板")} description={t("流程、组织、关系与分析，选择一个起点继续编辑。")} size="large" width={1100} className="qk-flow-templates"
    status={failed ? <span role="alert">{t("预览加载失败。")}<QuireButton size="xs" variant="ghost" onClick={() => retry(generation + 1)}>{t("重新加载")}</QuireButton></span>
      : <span className="qk-flow-templates__note">{t("使用模板将替换当前画布，可通过撤销恢复。")}</span>}
    footer={<><QuireButton variant="ghost" disabled={!choice || !urls[choice.id]} onClick={() => enlarge(!enlarged)}>{t(enlarged ? "返回模板" : "放大预览")}</QuireButton>
      <QuireButton variant="outline" onClick={close}>{t("取消")}</QuireButton>
      <QuireButton variant="solid" color="primary" disabled={locked || !choice} onClick={apply}>{t("使用模板")}</QuireButton></>}>
    {enlarged && choice ? <figure className="qk-flow-templates__enlarged">
      <img src={urls[choice.id]} alt={t("{label}放大预览", { label: choice.label })} /><figcaption>{choice.label} · {choice.description}</figcaption></figure> : <>
      <div className="qk-flow-templates__filters">
        <QuireSelect label={t("模板分类")} items={flowTemplateCategories.map(item => ({ value: item.id, label: t(item.label) }))}
          value={category} width="150px" onValueChange={value => setCategory(value ?? "all")} />
        <QuireInput value={query} onValueChange={setQuery} aria-label={t("搜索模板")} placeholder={t("搜索模板")} clearable width="220px" />
      </div>
      <div className="qk-flow-templates__body"><div className="qk-flow-templates__catalog"
        onDoubleClick={event => { if ((event.target as Element).closest('[role="option"]')) apply(); }}>
        {entries.length ? <QuirePresetGallery label={t("模板列表")} hideLabel items={entries.map(({ id, label, description }) => ({ value: id, label, description }))}
          value={choice?.id ?? null} minItemWidth="min(240px, 46%)" maxHeight="none" reserveColumns onSelect={select}
          renderPreview={({ item }) => <span className="qk-flow-templates__thumbnail" aria-hidden="true">
            {item.value === "blank" ? <QuireIcon name="plus" size={24} /> : urls[item.value] ? <img src={urls[item.value]} alt="" />
              : <span>{t(failed ? "预览暂不可用" : "生成预览…")}</span>}</span>} />
          : <QuireEmptyState role="status" title={t("没有匹配的模板，试试其他关键词。")} />}
      </div></div>
    </>}
    <div ref={setMount} className="qk-flow-templates__renderer" aria-hidden="true" />
  </QuireDialogContent>;
}
