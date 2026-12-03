import { Check } from "typebox/value";
import { WorkbookError } from "../../model/error";
import { copyWorkbookTextRuns, workbookTextRunSchema } from "../../model/text";
import type { WorkbookPrintPageText, WorkbookPrintPageTextVariant, WorkbookPrintTextField, WorkbookPrintTextSections } from "./types";

/** Supported dynamic fields shared by commands, print output and the XLSX mapper. */
export const workbookPrintTextFields = ["page", "pages", "sheet", "file", "date", "time"] as const;
/** Printable section order. */
export const workbookPrintTextPositions = ["left", "center", "right"] as const;
/** Maximum length of a single section including its field tokens. */
export const maximumWorkbookPrintSectionLength = 1024;
/** Largest explicit sheet starting page number. */
export const maximumWorkbookFirstPageNumber = 32767;
/** Default inches from the physical edge to the header and footer. */
export const defaultWorkbookPrintTextMargin = 0.3;

const fieldPattern = /\\(\\|\{\{)|\{\{(page|pages|sheet|file|date|time)\}\}/gu;

/** @param field - Supported dynamic value. @returns Token used in saved print text. */
export function formatWorkbookPrintField(field: WorkbookPrintTextField): string {
  return "{{" + field + "}}";
}

/** @param text - Plain section text. @returns Template text that keeps all characters literal. */
export function escapeWorkbookPrintText(text: string): string {
  return text.replace(/[\\]|\{\{/gu, match => "\\" + match);
}

/** @param template - Saved section text. @param literal - Maps ordinary text. @param field - Resolves a dynamic token.
 * @returns Mapped text with escaping and field boundaries preserved. */
export function replaceWorkbookPrintFields(template: string, literal: (text: string) => string,
  field: (name: WorkbookPrintTextField) => string): string {
  let result = "", cursor = 0;
  for (const match of template.matchAll(fieldPattern)) {
    result += literal(template.slice(cursor, match.index));
    result += match[1] ? literal(match[1]) : field(match[2] as WorkbookPrintTextField);
    cursor = match.index + match[0].length;
  }
  return result + literal(template.slice(cursor));
}

/** @param sections - Candidate text keyed by horizontal position. @returns Valid, detached text sections. */
function copySections(sections: WorkbookPrintTextSections | undefined): WorkbookPrintTextSections | undefined {
  if (sections === undefined) return;
  if (!sections || typeof sections !== "object" || Object.keys(sections).some(key => !workbookPrintTextPositions.some(pos => pos === key))) {
    throw new WorkbookError("invalid-input", "页眉页脚只支持左、中、右三处文字。");
  }
  const entries = workbookPrintTextPositions.flatMap(position => {
    const section = sections[position];
    if (section === undefined) return [];
    if (!section || typeof section.text !== "string" || section.text.length > maximumWorkbookPrintSectionLength ||
      section.style !== undefined && (!Check(workbookTextRunSchema.properties.style, section.style)
        || section.style.fontSize !== undefined && !Number.isInteger(section.style.fontSize))) {
      throw new WorkbookError("invalid-input", "请输入有效的页眉页脚文字和字体。");
    }
    if (!section.text) return [];
    const text = replaceWorkbookPrintFields(section.text, escapeWorkbookPrintText, formatWorkbookPrintField);
    if (text.length > maximumWorkbookPrintSectionLength) throw new WorkbookError("invalid-input", "页眉页脚文字过长。");
    const requested = section.style;
    const font = requested && Object.fromEntries(Object.entries(requested).filter(([, value]) => value !== false));
    if (typeof font?.fontFamily === "string" && /[,"&]/u.test(font.fontFamily)) {
      throw new WorkbookError("invalid-input", "页眉页脚字体名称不能包含引号、逗号或 &。");
    }
    const style = font && copyWorkbookTextRuns(text, [{ start: 0, end: text.length, style: font }])?.[0]?.style;
    return [[position, Object.freeze({ text, ...(style && { style }) })]];
  });
  if (entries.length) return Object.freeze(Object.fromEntries(entries));
}

/** @param variant - Candidate variant. @returns Detached variant, retaining an explicitly blank override. */
function copyVariant(variant: WorkbookPrintPageTextVariant | undefined): WorkbookPrintPageTextVariant | undefined {
  if (variant === undefined) return;
  if (!variant || typeof variant !== "object" || Array.isArray(variant)) throw new WorkbookError("invalid-input", "请输入有效的页眉页脚。");
  const header = copySections(variant.header), footer = copySections(variant.footer);
  return Object.freeze({ ...(header && { header }), ...(footer && { footer }) });
}

/** @param pageText - Candidate decorations. @returns Canonical immutable text and enabled variants. */
export function copyWorkbookPrintPageText(pageText: WorkbookPrintPageText | undefined): WorkbookPrintPageText | undefined {
  if (pageText === undefined) return;
  const variant = copyVariant(pageText)!;
  const { scaleWithDocument, alignWithMargins } = pageText;
  if ([scaleWithDocument, alignWithMargins].some(value => value !== undefined && typeof value !== "boolean")) {
    throw new WorkbookError("invalid-input", "请选择有效的页眉页脚布局。");
  }
  const first = copyVariant(pageText.first), even = copyVariant(pageText.even);
  const result = { ...variant, ...(first && { first }), ...(even && { even }),
    ...(scaleWithDocument === false && { scaleWithDocument }), ...(alignWithMargins === false && { alignWithMargins }) };
  if (Object.keys(result).length) return Object.freeze(result);
}

/** @param left - Earlier canonical text. @param right - Later canonical text. @returns Whether printed decorations match. */
export function sameWorkbookPrintPageText(left?: WorkbookPrintPageText, right?: WorkbookPrintPageText): boolean {
  return left === right || JSON.stringify(left) === JSON.stringify(right);
}
