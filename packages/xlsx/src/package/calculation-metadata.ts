import type { Element } from "@xmldom/xmldom";
import { copyWorkbookCalculationSettings, defaultWorkbookCalculationSettings,
  type WorkbookCalculationSettings } from "@quirekit/workbook";
import { hasKnownAttributes, hasKnownChildren } from "../opc/shape";
import { child, children, spreadNs } from "../opc/xml";

const calculationFeaturesUri = "{B58B0392-4F1F-4190-BB64-5DF3571DCE5F}";
const calculationFeaturesNs = "http://schemas.microsoft.com/office/spreadsheetml/2018/calcfeatures";

/** @param settings - Native calculation properties. @param name - Boolean attribute. @returns Its explicit true value. */
function enabled(settings: Element, name: string): boolean {
  return /^(?:1|true)$/u.test(settings.getAttribute(name)?.trim() ?? "");
}

/** @param workbook - The workbook root. @returns Whether the producer explicitly saved a completed calculation without a full calculation on load. */
export function hasRetainedXlsxCalculation(workbook: Element): boolean {
  const settings = child(workbook, "calcPr");
  return !!settings && enabled(settings, "calcCompleted")
    && /^(?:0|false)$/u.test(settings.getAttribute("fullCalcOnLoad")?.trim() ?? "")
    && !enabled(settings, "forceFullCalc");
}

/** @param workbook - Workbook containing manual calculation settings. @returns Whether the source declares a calculation still needed. */
export function xlsxCalculationIsPending(workbook: Element): boolean {
  const settings = child(workbook, "calcPr");
  return !!settings && (/^(?:0|false)$/u.test(settings.getAttribute("calcCompleted")?.trim() ?? "")
    || enabled(settings, "fullCalcOnLoad") || enabled(settings, "forceFullCalc"));
}

/** @param workbook - The workbook root. @param restrictions - Import diagnostics for settings the evaluator cannot use.
 * @returns Supported native calculation options. */
export function readXlsxCalculationSettings(workbook: Element, restrictions: Set<string>): WorkbookCalculationSettings | undefined {
  const node = child(workbook, "calcPr");
  if (!node) return undefined;
  const attribute = (name: string) => node.hasAttribute(name) ? (node.getAttribute(name) ?? "").trim() : undefined;
  const mode = attribute("calcMode");
  if (mode !== undefined && !["auto", "manual", "autoNoTable"].includes(mode)) restrictions.add("工作簿计算模式含未知值");
  const calcOnSave = attribute("calcOnSave") ?? "1";
  const manual = mode === "manual" ? { mode, recalculateBeforeSave: calcOnSave === "1" || calcOnSave === "true" } as const : undefined;
  if (manual && !["0", "1", "false", "true"].includes(calcOnSave)) restrictions.add("工作簿保存前重算选项含未知值");
  const precision = attribute("fullPrecision") ?? "1";
  if (!["0", "1", "false", "true"].includes(precision)) restrictions.add("工作簿计算精度选项含未知值");
  const precisionAsDisplayed = precision === "0" || precision === "false";
  const iterate = attribute("iterate") ?? "0";
  const count = attribute("iterateCount") ?? String(defaultWorkbookCalculationSettings.maxIterations);
  const delta = attribute("iterateDelta") ?? String(defaultWorkbookCalculationSettings.maxChange);
  try {
    const settings = copyWorkbookCalculationSettings({
      iterativeCalculation: iterate === "1" || iterate === "true",
      maxIterations: /^\+?\d+$/u.test(count) ? Number(count) : NaN,
      maxChange: /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/u.test(delta) ? Number(delta) : NaN,
      precisionAsDisplayed,
      ...manual
    });
    if (["0", "1", "false", "true"].includes(iterate)) {
      return settings === defaultWorkbookCalculationSettings ? undefined : settings;
    }
  } catch {
    // Keep unsupported calculation attributes in the downloadable source package.
  }
  restrictions.add("迭代计算参数含暂未支持的值");
  return manual || precisionAsDisplayed
    ? copyWorkbookCalculationSettings({ ...defaultWorkbookCalculationSettings, ...manual, precisionAsDisplayed }) : undefined;
}

/** @param element - Native calculation properties. @param settings - Current calculation options.
 * @param baseline - Options read from the source package. */
export function writeXlsxCalculationSettings(element: Element, settings = defaultWorkbookCalculationSettings,
  baseline = defaultWorkbookCalculationSettings): void {
  const current = copyWorkbookCalculationSettings(settings);
  if (current.mode === "manual") {
    element.setAttribute("calcMode", "manual");
    element.setAttribute("calcOnSave", current.recalculateBeforeSave ? "1" : "0");
  } else if (baseline.mode === "manual") {
    element.setAttribute("calcMode", "auto");
    element.removeAttribute("calcOnSave");
  }
  if ((current.precisionAsDisplayed ?? false) !== (baseline.precisionAsDisplayed ?? false)) {
    element.setAttribute("fullPrecision", current.precisionAsDisplayed ? "0" : "1");
  }
  if (current.iterativeCalculation === baseline.iterativeCalculation && current.maxIterations === baseline.maxIterations
    && current.maxChange === baseline.maxChange) return;
  element.setAttribute("iterate", current.iterativeCalculation ? "1" : "0");
  element.setAttribute("iterateCount", String(current.maxIterations));
  element.setAttribute("iterateDelta", String(current.maxChange));
}

/** @param extension - Native workbook extension. @returns Whether it is a known calculation engine signature. */
export function isXlsxCalculationMetadata(extension: Element): boolean {
  const features = child(extension, "calcFeatures");
  if (!features || extension.namespaceURI !== spreadNs || extension.localName !== "ext"
    || extension.getAttribute("uri")?.toUpperCase() !== calculationFeaturesUri
    || !hasKnownAttributes(extension, ["uri"]) || !hasKnownChildren(extension, ["calcFeatures"], calculationFeaturesNs)
    || !hasKnownAttributes(features, [])) return false;
  const entries = children(features);
  // This version signature owns no formulas, cell metadata or related parts. The writer
  // keeps it verbatim and separately requests full recalculation on the next open.
  return entries.length > 0 && entries.every(feature => feature.namespaceURI === calculationFeaturesNs && feature.localName === "feature"
    && Boolean(feature.getAttribute("name")) && hasKnownAttributes(feature, ["name"]) && hasKnownChildren(feature, []));
}
