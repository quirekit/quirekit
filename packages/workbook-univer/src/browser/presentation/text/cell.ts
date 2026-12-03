import { BooleanNumber, createDocumentModelWithStyle, createParagraphId, type IDocumentBody, type ITextStyle } from "@univerjs/core";
import { copyWorkbookTextRuns, isWorkbookTextBoundary, type WorkbookTextCell, type WorkbookTextRun, type WorkbookTextStyle, type WorkbookTextStylePatch } from "@quirekit/workbook";
import { gridStyle } from "../styles";

const styles = ["fontFamily", "fontSize", "bold", "italic", "underline", "strike", "color"] as const;
const defaultFont = { fontFamily: "Arial", fontSize: 11, bold: false, italic: false, underline: false, strike: false, color: "#000000" };

/** @param input - Literal value with text runs. @param base - Effective cell font.
 * @returns A native Docs snapshot used for grid drawing and the built-in cell editor. */
export function toGridText(input: WorkbookTextCell, base: WorkbookTextStyle) {
  // One UTF-16 code unit is retained per line break so text ranges can cross editor boundaries without remapping.
  const content = input.value.replace(/\n/gu, "\r");
  const font = gridTextStyle(base);
  const data = createDocumentModelWithStyle(content, font).getSnapshot();
  const body = data.body!;
  const markIds = new Set<string>();
  body.paragraphs = [...body.dataStream.matchAll(/\r/gu)].map(match => ({
    startIndex: match.index, paragraphId: createParagraphId(markIds)
  }));
  const runs = [];
  let offset = 0;
  for (const { start, end, style } of input.textRuns ?? []) {
    if (start > offset) runs.push({ st: offset, ed: start, ts: font });
    runs.push({ st: start, ed: end, ts: { ...font, ...gridTextStyle(style) } });
    offset = end;
  }
  if (offset < content.length) runs.push({ st: offset, ed: content.length, ts: font });
  body.textRuns = runs;
  return data;
}

/** @param patch - Character style delta from QuireKit. @returns Native Docs character attributes. */
export function gridTextStyle(patch: WorkbookTextStylePatch): ITextStyle {
  const { color, fontFamily, fontSize, bold, italic, underline, strike } = patch;
  return { ...gridStyle({ fontSize, bold, italic, underline, strike }),
    ...(fontFamily && { ff: fontFamily, eastAsiaFontFamily: fontFamily }),
    ...(color !== undefined && { cl: { rgb: color } }) };
}

/** @param body - Built-in cell input buffer. @returns Zero-copy length semantics with the document terminator removed. */
export function gridTextValue(body: IDocumentBody): string {
  return body.dataStream.replace(/\r\n$/u, "").replace(/\r/gu, "\n");
}

/** @param style - Native character attributes. @returns Supported independent Workbook font fields. */
export function fromGridTextStyle(style: ITextStyle): WorkbookTextStyle {
  const { ff, fs, bl, it, ul, st, cl } = style;
  const color = cl?.rgb;
  return {
    ...(ff && ff.length <= 128 && !/[\u0000-\u001f]/u.test(ff) && { fontFamily: ff }),
    ...(typeof fs === "number" && fs >= 1 && fs <= 409 && { fontSize: fs }),
    ...(bl != null && { bold: bl === BooleanNumber.TRUE }), ...(it != null && { italic: it === BooleanNumber.TRUE }),
    ...(ul?.s != null && { underline: ul.s === BooleanNumber.TRUE }), ...(st?.s != null && { strike: st.s === BooleanNumber.TRUE }),
    ...(color && /^#[0-9a-f]{6}$/iu.test(color) && { color: color.toUpperCase() })
  };
}

/** @param body - Native cell edit buffer. @param base - Current cell font. @param previous - Stored text when the editor opened.
 * @param prefix - Explicit text marker omitted from the stored value when present.
 * @param editorColor - Native editor theme foreground inherited by text typed without an explicit color.
 * @returns Literal text with supported edits recovered from the live buffer. */
export function fromGridText(body: IDocumentBody, base: WorkbookTextStyle, previous?: WorkbookTextCell, prefix = 0, editorColor?: string): WorkbookTextCell {
  const value = gridTextValue(body).slice(prefix);
  const inherited = { ...defaultFont, ...base };
  const prior = previous?.value === value ? previous.textRuns ?? [] : [];
  const runs: WorkbookTextRun[] = [];
  let priorIndex = 0;
  for (const { st, ed, ts } of body.textRuns ?? []) {
    const start = Math.max(0, st - prefix), end = Math.min(value.length, ed - prefix);
    if (!ts || start >= end || !isWorkbookTextBoundary(value, start) || !isWorkbookTextBoundary(value, end)) continue;
    while (priorIndex < prior.length && prior[priorIndex]!.end <= start) priorIndex++;
    const before = prior[priorIndex];
    const retained = before && before.start <= start && before.end >= end ? before.style : undefined;
    const native = fromGridTextStyle(ts);
    const style = Object.fromEntries(styles.flatMap(field => {
      const current = native[field];
      if (field === "color" && (!base.color && current === editorColor?.toUpperCase() || current === inherited.color)) return [];
      return current !== undefined && (current !== inherited[field] || current === retained?.[field]) ? [[field, current]] : [];
    }));
    runs.push({ start, end, style });
  }
  const textRuns = copyWorkbookTextRuns(value, runs);
  return { kind: "value", value, ...(textRuns && { textRuns }) };
}
