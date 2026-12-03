/** DrawingML namespaces and units shared by workbook import and export. */
export const drawingNamespace = "http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing";
export const drawingMainNamespace = "http://schemas.openxmlformats.org/drawingml/2006/main";
export const chartNamespace = "http://schemas.openxmlformats.org/drawingml/2006/chart";
export const creationIdNamespace = "http://schemas.microsoft.com/office/drawing/2014/main";
export const creationIdExtension = "{FF2B5EF4-FFF2-40B4-BE49-F238E27FC236}";
export const emuPerCssPixel = 9525;
export const drawingContentTypes = {
  drawing: "application/vnd.openxmlformats-officedocument.drawing+xml",
  chart: "application/vnd.openxmlformats-officedocument.drawingml.chart+xml"
} as const;
