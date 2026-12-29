import { formatDataValue, type DataField, type DataOption, type DataOptionColor, type DataTableDensity, type DataValue } from "@quirekit/data-view";
import type { QuireKitControlSize } from "@quirekit/ui";
import { dataViewMessages } from "./messages";

/** Fixed semantic choices shared by tags, field options and board headings. */
export const optionColors: readonly {value: DataOptionColor; label: string}[] = [
  {value: "neutral", label: "灰色"}, {value: "primary", label: "主题色"}, {value: "info", label: "蓝色"},
  {value: "success", label: "绿色"}, {value: "warning", label: "橙色"}, {value: "danger", label: "红色"}
];

const englishColors: Record<DataOptionColor, string> = {
  neutral: "Gray", primary: "Theme", info: "Blue", success: "Green", warning: "Orange", danger: "Red"
};
const englishOptions = optionColors.map(({value}) => ({value, label:englishColors[value]}));

/** @param en - English interface requested by the host. @returns Localized choices without changing their persisted semantic values. */
export function dataViewOptionColors(en = false) {
  return en ? englishOptions : optionColors;
}

/**
 * @param field - Current schema.
 * @param value - Original portable cell value.
 * @param en - English interface requested by the host.
 * @returns Presentation for cells, spoken actions and filter descriptions. Authored labels are never translated.
 */
export function dataViewDisplayValue(field: DataField, value: DataValue, en = false): string {
  if (typeof value === "boolean") return value ? dataViewMessages(en).yes : dataViewMessages(en).no;
  if (en && field.type === "multiSelect" && Array.isArray(value)) {
    return value.map(id => field.options.find(option => option.id === id)?.label ?? id).join(", ");
  }
  return formatDataValue(field, value);
}
/** Gives old documents stable color without rewriting their data.
 * @param option - Option with optional authored color.
 * @returns Theme semantic color independent of option label and order.
 */
export function optionColor(option: DataOption): DataOptionColor {
  if (option.color) return option.color;
  let hash = 0;
  for (const char of option.id) hash = (hash * 31 + char.codePointAt(0)!) >>> 0;
  return optionColors[hash % optionColors.length]!.value;
}
/** @param field - Declared field kind. @returns Registered semantic icon name. */
export function fieldIcon(field: DataField): string {
  return ({text: "type", number: "listNumbered", boolean: "check", date: "calendar", datetime: "clock", singleSelect: "circle", multiSelect: "listFilter"})[field.type];
}
/** @param density - Saved table spacing. @returns Public size shared by table and cells. */
export function tableSize(density?: DataTableDensity): QuireKitControlSize {
  return density === "compact" ? "xs" : density === "comfortable" ? "md" : "sm";
}
