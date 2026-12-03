import type { Element } from "@xmldom/xmldom";
import { isTrue } from "../../opc/xml";

/** @param range - Native grouping range. @param key - Automatic lower or upper flag.
 * @returns True for a bound inferred from the cache, including the native default. */
export function readPivotRangeAutomatic(range: Element, key: "autoStart" | "autoEnd"): boolean {
  const value = range.getAttribute(key);
  if (!range.hasAttribute(key)) return true;
  if (!["0", "1", "false", "true"].includes(value ?? "")) throw new Error("数据透视表使用了无效的自动分组边界。");
  return isTrue(value);
}
