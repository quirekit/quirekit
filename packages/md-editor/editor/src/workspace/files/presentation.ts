import { wordReport } from '../../vue/files/report';
import type { MdFilePreview } from './types';
import type { MdEditorLocale } from '../../types';
import { mdEditorMessages } from '../../vue/messages';
import type { MdFileIntent } from '../../vue/files/types';

/**
 * Keeps file presentation independent of asynchronous conversion ownership.
 * @param intent - Captured file intent, including any installed exporter.
 * @param locale - Current control language.
 * @returns Localized export labels and the actual artifact media type.
 */
export function fileExportPresentation(intent: Pick<MdFileIntent, 'exporter'>, locale: MdEditorLocale) {
  const text = mdEditorMessages[locale], exporter = intent.exporter;
  if (!exporter) return { title: text.wordExport, hint: text.wordExportHint, converting: text.wordConverting,
    download: text.wordDownload, error: text.wordError,
    mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', extension: 'docx' } as const;
  const format = (template: string): string => template.replace('{format}', exporter.format);
  return { title: format(text.formatExport), hint: format(text.formatExportHint), converting: format(text.formatConverting),
    download: format(text.formatDownload), error: format(text.formatError), mime: exporter.mimeType, extension: exporter.extension } as const;
}

/** Shared utility classes keep file rows within the available mobile panel width. */
export const mdFileClasses = {
  body: "flex min-w-0 flex-col gap-qk-inline [&_p]:m-0",
  hint: "text-qk-text-secondary",
  notice: "qk-type-helper text-qk-text-tertiary",
  template: "flex items-center gap-qk-inline",
  summary: "flex flex-col gap-qk-inline",
  divider: "text-qk-text-tertiary",
  diagnostics: "m-0 flex max-h-48 flex-col gap-1 overflow-auto pl-5 qk-type-helper text-qk-text-secondary",
  upload: "flex flex-wrap items-center gap-qk-inline",
  metadata: "text-qk-helper text-qk-text-muted",
  file: "min-w-0 flex-1",
  name: "truncate",
} as const;

/** @param word - Word import instead of plain source. @param locale - Control language.
 * @returns Localized selection and rejection messages with their actual constraints. */
export function mdImportPresentation(word: boolean, locale: MdEditorLocale) {
  const text = mdEditorMessages[locale];
  return word
    ? { label: text.wordChooseFile, hint: text.wordFileLimit, accept: ".docx", maxFileSize: 20_000_000 }
    : { label: text.chooseFile, hint: text.fileTooLarge, accept: ".md,.markdown,.txt", maxFileSize: 2_000_000 };
}

/**
 * @param intent - Captured import or export.
 * @param locale - Current control language.
 * @param preview - Only the latest conversion result.
 * @returns Accessible messages and report for the current file task.
 */
export function mdFilePresentation(intent: MdFileIntent, locale: MdEditorLocale, preview: MdFilePreview) {
  const text = mdEditorMessages[locale], format = fileExportPresentation(intent, locale);
  const plain = intent.mode === "markdownImport", word = intent.mode === "wordImport";
  const warnings = preview.diagnostics.filter(item => item.severity === "warning").length;
  return { ...format,
    title: plain ? text.markdown : word ? text.wordImport : format.title,
    hint: plain ? text.markdownImportHint : word ? text.wordImportHint : format.hint,
    converting: plain ? text.fileReading : word ? text.wordConverting : format.converting,
    error: !preview.error ? "" : preview.error === "conversion" ? format.error : text[preview.error],
    blocked: preview.busy || !preview.ready || !!preview.error || !preview.body.trim(),
    template: preview.templateName ?? text.defaultExportStyle,
    summary: warnings ? text.wordReport + " (" + warnings + ")" : text.wordNoLoss,
    pages: preview.pages === undefined ? "" : text.exportPages.replace("{count}", String(preview.pages)),
    report: wordReport(preview.diagnostics, locale, intent.exporter),
  };
}
