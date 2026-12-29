import { createDocumentId } from "../../../document/identity";
import { sourceChild } from "../../xml/parse";
import type { StaticPlan } from "../static-content/types";
import { append, editsFor } from "../static-content/xml";

/**
 * Table 4 permits omission but the appendix requires DocID. Allocate once for the new copy
 * before any later projection. Nonempty producer values remain subject to final verification.
 * @param plan - Current ordinary candidate, never the original signed bytes.
 */
export function projectArchiveIdentity(plan: StaticPlan): void {
  const path = "OFD.xml", body = sourceChild(plan.base.xml.get(path)!.root, "DocBody")!;
  const info = sourceChild(body, "DocInfo");
  const field = info && sourceChild(info, "DocID");
  if (field && (field.text.trim() || field.children.length)) return;

  const id = createDocumentId(), edits = editsFor(plan, path);
  if (field) {
    edits.push(field.selfClosing ? append(field, id) : { start: field.contentAt, end: field.closeAt, value: id });
  } else {
    const parent = info ?? body, colon = parent.name.indexOf(":");
    const prefix = parent.name.slice(0, colon + 1);
    const value = "<" + prefix + "DocID>" + id + "</" + prefix + "DocID>";
    const content = info ? value : "<" + prefix + "DocInfo>" + value + "</" + prefix + "DocInfo>";
    edits.push(parent.selfClosing ? append(parent, content) : { start: parent.contentAt, end: parent.contentAt, value: content });
  }
  plan.changes.push({ clause: "GB/T 33190 表 4", path, message: "原件缺少有效值，仅为新生成的归档副本分配 DocID " + id + "。" });
}
