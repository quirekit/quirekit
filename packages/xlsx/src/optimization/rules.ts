import { XMLSerializer, type Element } from "@xmldom/xmldom";
import { hasKnownAttributes } from "../opc/shape";
import { children, readIndex, spreadNs } from "../opc/xml";

const numeric = /^[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][-+]?\d+)?$/u;
const staticRules = new Set(["cellIs", "duplicateValues", "uniqueValues", "top10", "aboveAverage"]);
const attributes = ["type", "dxfId", "priority", "stopIfTrue", "operator", "percent", "bottom", "rank", "aboveAverage", "equalAverage", "stdDev"];

/** @param group - Rule application region. @param rule - Native conditional condition.
 * @param serializer - Standard XML serializer. @returns A key for comparable static rules, including their exact ranges. */
function staticRuleKey(group: Element, rule: Element, serializer: XMLSerializer): string | undefined {
  if (!hasKnownAttributes(group, ["sqref"]) || group.namespaceURI !== spreadNs || rule.namespaceURI !== spreadNs
    || !group.getAttribute("sqref") || !hasKnownAttributes(rule, attributes) || readIndex(rule, "dxfId") === undefined) return;
  const type = rule.getAttribute("type") ?? "";
  if (!staticRules.has(type)) return;
  const members = children(rule);
  if (type === "cellIs") {
    if (!members.length || members.some(member => member.namespaceURI !== spreadNs || member.localName !== "formula"
      || !hasKnownAttributes(member, []) || children(member).length || !numeric.test(member.textContent?.trim() ?? ""))) return;
  } else if (members.length) return;
  const body = rule.cloneNode(true) as Element;
  body.removeAttribute("priority");
  return group.getAttribute("sqref") + "\n" + serializer.serializeToString(body);
}

/** @param worksheet - Native sheet XML. @returns Number of redundant adjacent static rules discarded. */
export function removeXlsxConditionalDuplicates(worksheet: Element): number {
  if (worksheet.getElementsByTagNameNS("*", "extLst").length || worksheet.getElementsByTagNameNS("*", "AlternateContent").length) return 0;
  const groups = children(worksheet, "conditionalFormatting");
  const entries = groups.flatMap(group => children(group, "cfRule").map(rule => ({ group, rule, priority: readIndex(rule, "priority") ?? 0 })));
  if (entries.some(entry => entry.priority < 1) || new Set(entries.map(entry => entry.priority)).size !== entries.length) return 0;
  const serializer = new XMLSerializer();
  let previous: string | undefined;
  let removed = 0;
  // Only adjacent evaluations of the same deterministic rule are redundant. Keep original priorities for other rules.
  for (const { group, rule } of entries.sort((a, b) => a.priority - b.priority)) {
    const key = staticRuleKey(group, rule, serializer);
    if (key !== undefined && key === previous) {
      group.removeChild(rule);
      if (!children(group).length) worksheet.removeChild(group);
      removed++;
    }
    previous = key;
  }
  return removed;
}
