import { CellValueType, type ICellData, type ICellDataForSheetInterceptor, type ICellRenderContext } from "@univerjs/core";
import { workbookListColors, workbookListSelections, type WorkbookListValidationDefinition } from "@quirekit/workbook";

const ruleColors = new WeakMap<WorkbookListValidationDefinition, ReturnType<typeof workbookListColors>>();

/** @param rgb - Published opaque fill color. @returns A foreground with dark/light contrast. */
function foreground(rgb: string): string {
  const [red, green, blue] = [1, 3, 5].map(offset => {
    const channel = Number.parseInt(rgb.slice(offset, offset + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red! + 0.7152 * green! + 0.0722 * blue! > 0.179 ? "#000000" : "#FFFFFF";
}

/** @param ctx - Canvas clipped to the active viewport. @param info - Native worksheet-space geometry.
 * @param value - Published cell value. @param multiple - Whether it contains multiple ordered choices.
 * @param colorOf - The rule's label color lookup. */
function paint(ctx: CanvasRenderingContext2D, info: ICellRenderContext, value: string | number | boolean, multiple: boolean,
  colorOf: (label: string) => string): void {
  const { startX, startY, endX, endY } = info.primaryWithCoord;
  const width = endX - startX - 4, height = Math.min(21, endY - startY - 4);
  if (width < 12 || height < 8) return;
  const labels = workbookListSelections(value, multiple, Math.ceil(width / 14));
  const y = (startY + endY - height) / 2, right = endX - 2;
  let x = startX + 2;
  // Worksheet-space geometry shares the native pane transform and cell clipping.
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, width, height);
  ctx.clip();
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.font = String(Math.min(13, height - 2)) + "px Arial, sans-serif";
  for (const label of labels) {
    if (right - x < 12) break;
    const fill = colorOf(label);
    const size = Math.min(right - x, Math.max(12, Math.ceil(ctx.measureText(label).width) + 10));
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.roundRect(x, y, size, height, 3);
    ctx.fill();
    ctx.fillStyle = foreground(fill);
    ctx.fillText(label, x + 5, y + height / 2);
    x += size + 3;
  }
  ctx.restore();
}

/** @param cell - Existing display projection. @param raw - Stored or calculated grid value.
 * @param rule - Sparse list rule at this coordinate. @returns The grid value with display-only option labels. */
export function decorateGridListLabels(cell: ICellDataForSheetInterceptor, raw: ICellData,
  rule: WorkbookListValidationDefinition): ICellDataForSheetInterceptor {
  if (!rule.optionColors || raw.v === "" || raw.v == null || cell.fontRenderExtension?.isSkip || cell.customRender?.length) return cell;
  const value = raw.t === CellValueType.BOOLEAN ? raw.v === true || raw.v === 1 || raw.v === "1" : raw.v;
  if (raw.t !== CellValueType.BOOLEAN && raw.t !== CellValueType.STRING && raw.t !== CellValueType.NUMBER) return cell;
  let colorOf = ruleColors.get(rule);
  if (!colorOf) {
    colorOf = workbookListColors(rule);
    ruleColors.set(rule, colorOf);
  }
  if (!colorOf) return cell;
  const lookup = colorOf;
  return {
    ...cell,
    coverable: false,
    fontRenderExtension: { ...cell.fontRenderExtension, isSkip: true },
    customRender: [{ drawWith(ctx, info) { paint(ctx, info, value, rule.multiple === true, lookup); } }]
  };
}
