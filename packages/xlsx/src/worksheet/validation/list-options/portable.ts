import type { Element } from "@xmldom/xmldom";
import { hasKnownAttributes } from "../../../opc/shape";
import { child, children, readIndex, spreadNs } from "../../../opc/xml";
import type { XlsxListOptions, XlsxListOptionsRecord } from "./types";

const namespace = "urn:quirekit:spreadsheet:list-options:1";

/** @param element - Worksheet extension. @returns Whether this codec owns its envelope. */
export function isXlsxListOptionsExtension(element: Element): boolean {
  return element.namespaceURI === spreadNs && element.localName === "ext" && element.getAttribute("uri") === namespace;
}

/** @param targets - Native rule target. @param formula - Native list source.
 * @returns Key that ties settings to both the target and the rule's list source. */
export function xlsxListOptionsKey(targets: string, formula: string): string {
  return JSON.stringify([targets.trim().replace(/\s+/gu, " "), formula.trim().replace(/^=/u, "")]);
}

/** @param worksheet - Native rule owner. @returns Extra settings validated before association with native rules. */
export function readXlsxPortableListOptions(worksheet: Element): Map<string, XlsxListOptions> {
  const result = new Map<string, XlsxListOptions>();
  const group = child(worksheet, "extLst");
  const extensions = group ? children(group).filter(isXlsxListOptionsExtension) : [];
  if (!extensions.length) return result;
  const extension = extensions[0]!;
  const [lists, ...unrecognized] = children(extension);
  if (extensions.length !== 1 || !hasKnownAttributes(extension, ["uri"]) || lists?.namespaceURI !== namespace
    || lists.localName !== "lists" || !hasKnownAttributes(lists, []) || unrecognized.length) {
    throw new Error("工作表包含无法识别的下拉选项配置。");
  }
  for (const list of children(lists)) {
    const targets = list.getAttribute("sqref"), formula = list.getAttribute("formula");
    const multiple = list.getAttribute("multiple"), colored = list.getAttribute("colored");
    const key = xlsxListOptionsKey(targets ?? "", formula ?? "");
    if (list.namespaceURI !== namespace || list.localName !== "list"
      || !hasKnownAttributes(list, ["sqref", "formula", "multiple", "colored"])
      || !targets || !formula || result.has(key) || multiple !== null && multiple !== "1" || colored !== null && colored !== "1"
      || !multiple && !colored) throw new Error("无效的下拉选项配置。");
    const colors: (string | null)[] = [];
    for (const item of children(list)) {
      const index = readIndex(item, "index"), rgb = item.getAttribute("rgb");
      if (!colored || item.namespaceURI !== namespace || item.localName !== "color"
        || !hasKnownAttributes(item, ["index", "rgb"]) || children(item).length
        || index === undefined || index >= 255 || colors[index] || !rgb || !/^#[\da-f]{6}$/iu.test(rgb)) {
        throw new Error("无效的下拉选项颜色。");
      }
      while (colors.length <= index) colors.push(null);
      colors[index] = rgb;
    }
    result.set(key, { ...(multiple && { multiple: true }), ...(colored && { optionColors: colors }) });
  }
  return result;
}

/** @param worksheet - Staged worksheet. @param records - Settings authored alongside its current native list rules. */
export function writeXlsxPortableListOptions(worksheet: Element, records: readonly XlsxListOptionsRecord[]): void {
  let group = child(worksheet, "extLst");
  if (group) for (const extension of children(group).filter(isXlsxListOptionsExtension)) group.removeChild(extension);
  if (!records.length) {
    if (group && !children(group).length) worksheet.removeChild(group);
    return;
  }
  const document = worksheet.ownerDocument!;
  if (!group) {
    group = document.createElementNS(spreadNs, "extLst");
    worksheet.appendChild(group);
  }
  const extension = document.createElementNS(spreadNs, "ext");
  extension.setAttribute("uri", namespace);
  const lists = document.createElementNS(namespace, "qkl:lists");
  for (const { targets, formula, settings } of records) {
    const list = document.createElementNS(namespace, "qkl:list");
    list.setAttribute("sqref", targets);
    list.setAttribute("formula", formula);
    if (settings.multiple) list.setAttribute("multiple", "1");
    if (settings.optionColors) {
      list.setAttribute("colored", "1");
      settings.optionColors.forEach((color, index) => {
        if (!color) return;
        const item = document.createElementNS(namespace, "qkl:color");
        item.setAttribute("index", String(index));
        item.setAttribute("rgb", color);
        list.appendChild(item);
      });
    }
    lists.appendChild(list);
  }
  extension.appendChild(lists);
  group.appendChild(extension);
}
