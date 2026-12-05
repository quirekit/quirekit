import { defaultWorkbookPrintTextMargin, formatWorkbookPrintArea, formatWorkbookPrintBreak, formatWorkbookPrintTitles, type WorkbookWorksheetPrintLayout } from "@quirekit/workbook";

/** @param layout - Saved settings. @returns Model-readable A1 areas and physical page settings. */
export function presentWorkbookPrintLayout(layout: WorkbookWorksheetPrintLayout) {
  const { areas, titleRows, bottomTitleRows, titleColumns, rowBreaks, columnBreaks, horizontalCentered = false, verticalCentered = false, ...settings } = layout;
  return { ...settings, horizontalCentered, verticalCentered, areas: areas.map(area => formatWorkbookPrintArea(area)),
    rowBreaks: (rowBreaks ?? []).map(position => formatWorkbookPrintBreak(position, "row")),
    columnBreaks: (columnBreaks ?? []).map(position => formatWorkbookPrintBreak(position, "column")),
    titleRows: titleRows ? formatWorkbookPrintTitles(titleRows, "row") : null,
    bottomTitleRows: bottomTitleRows ? formatWorkbookPrintTitles(bottomTitleRows, "row") : null,
    titleColumns: titleColumns ? formatWorkbookPrintTitles(titleColumns, "column") : null };
}

/** @param layout - Saved settings after the change. @returns Concrete summary for approval. */
export function describeWorkbookPrintLayout(layout: WorkbookWorksheetPrintLayout | undefined): string {
  if (!layout) return "Reset the saved print layout";
  const { areas, titleRows, bottomTitleRows, titleColumns, paper, landscape, scaling, margins, pageOrder, gridlines,
    rowBreaks, columnBreaks, pageText, firstPageNumber, horizontalCentered, verticalCentered } = presentWorkbookPrintLayout(layout);
  const regions = areas.length ? areas.join(", ") : "the occupied worksheet";
  const repetitions = [titleRows && `rows ${titleRows}`, titleColumns && `columns ${titleColumns}`,
    bottomTitleRows && `rows ${bottomTitleRows} at the bottom`].filter(Boolean);
  const scale = scaling.kind === "percent" ? `${scaling.percent}% scale`
    : `fit ${scaling.width || "automatic"} pages wide and ${scaling.height || "automatic"} tall`;
  const breaks = [rowBreaks.length && `rows ${rowBreaks.join(", ")}`, columnBreaks.length && `columns ${columnBreaks.join(", ")}`].filter(Boolean);
  const text = [["regular", pageText], ["first", pageText?.first], ["even", pageText?.even]] as const;
  const sections = text.flatMap(([name, variant]) => {
    if (!variant) return [];
    const entries = (["header", "footer"] as const).flatMap(kind => (["left", "center", "right"] as const).flatMap(position => {
      const value = variant[kind]?.[position]?.text;
      return value ? [`${name} ${kind} ${position}: ${JSON.stringify(value)}`] : [];
    }));
    return entries.length || name === "regular" ? entries : [`blank text for ${name} pages`];
  });
  return [
    `Print ${regions} on ${paper.toUpperCase()} ${landscape ? "landscape" : "portrait"} pages`,
    repetitions.length ? `Repeat ${repetitions.join(" and ")}` : "Use no repeated titles",
    `Use ${scale} with margins of ${margins.left}, ${margins.right}, ${margins.top}, and ${margins.bottom} inches (left, right, top, bottom)`,
    `Position the body ${horizontalCentered ? "centered horizontally" : "at the left margin"} and ${verticalCentered ? "centered vertically" : "at the top margin"}`,
    `Advance pages ${pageOrder === "downThenOver" ? "down then across" : "across then down"}`,
    breaks.length ? `Use manual page breaks before ${breaks.join(" and ")}${scaling.kind === "fit" ? " when using percentage scaling" : ""}` : "Use automatic breaks only",
    firstPageNumber === undefined ? "Number pages automatically" : `Start page numbering at ${firstPageNumber}`,
    sections.length ? `Print ${sections.join("; ")}` : "Use no header or footer text",
    ...(pageText ? [`Use header and footer insets of ${margins.header ?? defaultWorkbookPrintTextMargin} and ${margins.footer ?? defaultWorkbookPrintTextMargin} inches`,
      pageText.scaleWithDocument === false ? "Keep the header and footer font size" : "Scale header and footer text with the worksheet",
      pageText.alignWithMargins === false ? "Use sheet-independent horizontal placement" : "Align header and footer to the left and right margins"] : []),
    gridlines ? "Print gridlines" : "Hide printed gridlines"
  ].join(". ");
}
