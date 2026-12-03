import type { Element } from "@xmldom/xmldom";
import type { WorkbookPivotValue, WorkbookSession } from "@quirekit/workbook";
import { hasKnownAttributes, hasKnownChildren } from "../../opc/shape";
import { spreadNs } from "../../opc/xml";
import { readXlsxDateSerial, writeXlsxDateSerial } from "../../value/date";
import { decodeXlsxText, encodeXlsxText } from "../../worksheet/text";
import { pivotChild } from "../xml";
import { readXlsxPivotTime, writeXlsxPivotTime } from "./time";

/** @param item - Direct cache value. @param dateSystem - Workbook epoch when dates are admitted.
 * @param shared - Whether this node is from the shared list, which permits a retained unused item.
 * @returns Typed SpreadsheetML record value. */
export function readPivotValue(item: Element, dateSystem?: WorkbookSession["dateSystem"], shared = false): WorkbookPivotValue {
  const allowed = shared && ["0", "1", "false", "true"].includes(item.getAttribute("u") ?? "") ? ["v", "u"] : ["v"];
  if (item.namespaceURI !== spreadNs || !hasKnownChildren(item, []) || !hasKnownAttributes(item, allowed)) {
    throw new Error("数据透视表的缓存包含未映射的数据类型。");
  }
  const value = item.getAttribute("v") ?? "";
  switch (item.localName) {
    case "m": return null;
    case "s": return decodeXlsxText(value);
    case "n": if (/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/iu.test(value) && Number.isFinite(Number(value))) return Number(value); break;
    case "b": if (["0", "1", "true", "false"].includes(value)) return value === "1" || value === "true"; break;
    case "d": {
      const serial = dateSystem && (readXlsxPivotTime(value, dateSystem) ?? readXlsxDateSerial(value, dateSystem));
      if (serial !== undefined) return serial;
      break;
    }
  }
  throw new Error("数据透视表的缓存包含未映射的数据类型。");
}

/** @param parent - Cache shared item list. @param value - Validated source value.
 * @param dateSystem - Workbook epoch for a date-typed value. @param clock - Whether a numeric value is a pure clock time. */
export function writePivotValue(parent: Element, value: WorkbookPivotValue, dateSystem?: WorkbookSession["dateSystem"], clock = false): void {
  if (value === null) pivotChild(parent, "m");
  else if (dateSystem && typeof value === "number") {
    pivotChild(parent, "d", { v: clock ? writeXlsxPivotTime(value, dateSystem) : writeXlsxDateSerial(value, dateSystem) });
  }
  else pivotChild(parent, typeof value === "number" ? "n" : typeof value === "boolean" ? "b" : "s", {
    v: typeof value === "string" ? encodeXlsxText(value) : value
  });
}
