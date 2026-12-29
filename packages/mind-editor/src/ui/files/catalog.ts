import { createMindMapTemplate, mindMapTemplates } from "@quirekit/mind-map";
import type { MindEditorTranslate } from "../../locale/types";
import { mindEditorTemplateLabels } from "../../locale/templates";
import type { MindEditorFile, MindEditorGalleryEntry, MindEditorImportReport } from "./types";

/** @returns Canonical sources owned by one template panel, stable across filters and locale changes. */
export function createMindTemplateCatalog(): readonly MindEditorGalleryEntry[] {
  return mindMapTemplates.map(template => ({...template,document:createMindMapTemplate(template.id)}));
}

/** @param sources - Original templates. @param locale - Per-instance locale. @returns Localized labels retaining canonical documents. */
export function localizeMindTemplates(sources: readonly MindEditorGalleryEntry[],locale: string): readonly MindEditorGalleryEntry[] {
  return sources.map(value => ({...value,...mindEditorTemplateLabels(value,locale)}));
}

/**
 * @param templates - Localized catalog.
 * @param category - Active category, or all.
 * @param query - User filter.
 * @param t - Instance translator.
 * @returns Shared choices and lookup for visible preview cards.
 */
export function mindTemplateGallery(templates: readonly MindEditorGalleryEntry[],category: string,query: string,t: MindEditorTranslate) {
  const categories = (["all","style","work","life","analysis"] as const).map(value => ({value,label:t(`${value}Templates`)}));
  const search = query.trim().toLocaleLowerCase();
  const filtered = templates.filter(template => (category === "all" || template.category === category)
    && `${template.title} ${template.description}`.toLocaleLowerCase().includes(search));
  const presets = filtered.map(({id,title,description}) => ({value:id,label:title,description}));
  return {categories,presets,byId:new Map<string,MindEditorGalleryEntry>(filtered.map(item => [item.id,item]))};
}

/** @param file - Multi-canvas source. @param t - Instance translator. @returns Entries retaining file order and canonical indices. */
export function mindEditorSheetItems(file: MindEditorFile | null,t: MindEditorTranslate) {
  return file?.sheets.map((sheet,index) => ({
    value:String(index), label:t("importSheet",{index:index+1,title:sheet.title || t("untitledCanvas")}),
    description:t("centralTopic",{title:sheet.document.root.text})
  })) ?? [];
}

/** @param report - Last completed conversion. @param t - Instance translator. @returns One undo hint or a bounded set of differences. */
export function mindEditorImportFeedback(report: MindEditorImportReport | null,t: MindEditorTranslate) {
  const exporting = report?.operation === "export";
  const diagnostics = report?.diagnostics ?? [];
  const limit = 20;
  return {
    success:report && !exporting && !diagnostics.length
      ? {title:t("imported",{title:report.title}),description:t("importUndo"),closable:true} : undefined,
    title:t(exporting ? "exportPartial" : "importPartial"),
    message:report && diagnostics.length ? t(exporting ? "exportDifferences" : "importDifferences",{title:report.title,count:diagnostics.length}) : "",
    help:t(exporting ? "exportConversionHelp" : "conversionHelp"),
    differences:diagnostics.slice(0,limit).map(({code,path,message}) => ({
      path,message,label:t(code === "unsupported-field" ? "unsupportedField" : code === "fallback" ? "fallback" : "diagnosticsTruncated")
    })),
    truncated:diagnostics.length > limit
  };
}
