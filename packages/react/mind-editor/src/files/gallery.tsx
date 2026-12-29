import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { QuireButton, QuireEmptyState, QuireIcon, QuireInput, QuirePresetGallery, QuireSelect } from "@quirekit/ui-react";
import { createMindTemplateCatalog, localizeMindTemplates, mindTemplateGallery } from "@quirekit/mind-editor/controls";
import { MindPreview } from "./preview";
import type { MindGalleryProps } from "./types";

/** @param props - One panel-local filter and review surface. @returns Template choices and a separate confirmation preview. */
export function MindGallery({t,locale,renderer,theme,disabled,applying,selected,select,apply}: MindGalleryProps) {
  const gallery = useRef<HTMLElement>(null), detail = useRef<HTMLElement>(null);
  const [query,search] = useState(""), [category,filter] = useState("all");
  const sources = useMemo(createMindTemplateCatalog,[]);
  const templates = useMemo(() => localizeMindTemplates(sources,locale),[sources,locale]);
  const choices = useMemo(() => mindTemplateGallery(templates,category,query,t),[templates,category,query,t]);
  const template = templates.find(entry => entry.id === selected);
  const previous = useRef(selected);
  useLayoutEffect(() => {
    if (previous.current === selected) return;
    previous.current = selected;
    (selected ? detail : gallery).current?.focus({preventScroll:true});
  },[selected]);
  return <>
    <section ref={gallery} className="qk-mind-editor__gallery" aria-label={t("library")} tabIndex={-1}>
      <div className="qk-mind-editor__gallery-heading"><h2>{t("startTemplate")}</h2><span>{t("templateCount",{count:choices.presets.length})}</span></div>
      <div className="qk-mind-editor__gallery-filters">
        <QuireSelect label={t("category")} value={category} size="sm" width="140px" onValueChange={value => filter(value || "all")} items={choices.categories}/>
        <QuireInput value={query} onValueChange={search} aria-label={t("searchTemplates")} size="sm" clearable
          placeholder={t("searchTemplates")} width="100%" leading={<QuireIcon name="search"/>}/>
      </div>
      <div className="qk-mind-editor__gallery-scroll">
        <QuirePresetGallery label={t("library")} items={choices.presets} value={selected} onSelect={select} hideLabel reserveColumns
          maxHeight="none" minItemWidth="165px" disabled={disabled} empty={<QuireEmptyState size="sm" title={t("noTemplates")}/>}
          renderPreview={({item}) => <MindPreview t={t} locale={locale} renderer={renderer} theme={theme} document={choices.byId.get(item.value)!.document}/>}/>
      </div>
    </section>
    <section ref={detail} className="qk-mind-editor__file-detail" aria-label={t("selectedPreview")} tabIndex={-1}>
      {template && <>
        <div className="qk-mind-editor__file-detail-heading"><strong className="qk-mind-editor__file-name">{template.title}</strong>
          <QuireButton size="xs" variant="ghost" disabled={applying} onClick={() => select(null)}>{t("backTemplates")}</QuireButton></div>
        <p className="qk-mind-editor__outline-note">{template.description}</p>
        <MindPreview t={t} locale={locale} renderer={renderer} theme={theme} document={template.document} priority="selection"/>
        <p className="qk-mind-editor__outline-note">{t("centralTopic",{title:template.document.root.text})}</p>
        <div className="qk-mind-editor__file-apply"><p className="qk-mind-editor__outline-note">{t("replaceWarning")}</p>
          <QuireButton disabled={disabled} size="sm" color="primary" variant="solid" onClick={() => apply(template.document)}>
            {applying ? t("applying") : t("useCanvas")}
          </QuireButton></div>
      </>}
    </section>
  </>;
}
