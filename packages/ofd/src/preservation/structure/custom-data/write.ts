import { resolveSourceLocation } from "../../archive";
import { OFDSourceError } from "../../error";
import type { SourceBase } from "../../model/types";
import { applySourceEdits } from "../../xml/edits";
import { ofdElementName } from "../../xml/names";
import { ofdNamespace, parseSourceXml, sourceChild, sourceChildren } from "../../xml/parse";
import { editableSourceDocument } from "../documents";
import type { OFDSetCustomDataChange } from "../types";
import { readSourceCustomData, rememberSourceCustomPayload } from "./read";
import { writeCustomSchema } from "./schema";
import { appendCustomXml, escapeCustomXml, freeCustomPath, loadCustomXml } from "./xml";

/**
 * Writes one business payload and its standard CustomTags references atomically.
 * @param base - Current source graph.
 * @param change - Namespace and complete opaque text.
 * @param entries - Private transaction-owned archive entries.
 */
export function setSourceCustomData(
  base: SourceBase,
  change: OFDSetCustomDataChange,
  entries: Map<string, Uint8Array>
): void {
  if (
    typeof change.namespace !== "string" ||
    !change.namespace ||
    change.namespace.length > 1024 ||
    typeof change.value !== "string" ||
    change.value.length > 1_000_000 ||
    /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]|\p{Surrogate}/u.test(
      change.namespace + change.value
    )
  ) {
    throw new OFDSourceError("Invalid custom-data payload.");
  }

  const root = editableSourceDocument(base, change.documentPath);

  const payloadUnchanged = readSourceCustomData(base, change.documentPath, change.namespace) === change.value;
  if (payloadUnchanged && change.schema === undefined) {
    return;
  }

  const directory = change.documentPath.slice(0, change.documentPath.lastIndexOf("/") + 1);
  const location = sourceChild(root, "CustomTags")?.text.trim();
  const listPath = location
    ? resolveSourceLocation(change.documentPath, location)
    : freeCustomPath(entries, directory + "CustomData/Tags");
  const list = location
    ? loadCustomXml(entries, listPath)
    : parseSourceXml(
        new TextEncoder().encode(`<ofd:CustomTags xmlns:ofd="${ofdNamespace}"/>`),
        listPath
      );
  const tags = sourceChildren(list.root, "CustomTag");
  const existing = tags.find(tag => tag.attributes.get("NameSpace")?.value === change.namespace);
  const dataPath = existing
    ? resolveSourceLocation(listPath, sourceChild(existing, "FileLoc")?.text.trim() ?? "")
    : freeCustomPath(entries, directory + "CustomData/Data");

  if (
    tags.filter(
      tag =>
        resolveSourceLocation(listPath, sourceChild(tag, "FileLoc")?.text.trim() ?? "") === dataPath
    ).length > 1
  ) {
    throw new OFDSourceError("Business payload path is shared by multiple namespaces.");
  }
  const schemaNode = existing && sourceChild(existing, "SchemaLoc");
  const schemaPath = writeCustomSchema(entries, listPath, schemaNode, change.schema);
  if (!payloadUnchanged) {
    // Opaque business text uses CDATA so ordinary JSON remains outside entity-expansion budgets.
    const payload = change.value.replaceAll("]]>", "]]]]><![CDATA[>");
    const data = new TextEncoder().encode(
      `<Data xmlns="${escapeCustomXml(change.namespace)}"><![CDATA[${payload}]]></Data>`
    );
    entries.set(dataPath, data);
    // The CDATA sections read back as exactly this text, so reading the new revision needs no parse.
    rememberSourceCustomPayload(data, change.namespace, change.value);
  }

  const name = ofdElementName(existing ?? list.root);
  const schemaXml = schemaPath
    ? `<${existing ? name("SchemaLoc") : name("SchemaLoc", false)}>/${escapeCustomXml(schemaPath)}</${name("SchemaLoc", false)}>`
    : "";

  if (!existing) {
    const xml = `<${name("CustomTag")} NameSpace="${escapeCustomXml(change.namespace)}">${schemaXml}<${name("FileLoc", false)}>/${escapeCustomXml(dataPath)}</${name("FileLoc", false)}></${name("CustomTag", false)}>`;
    entries.set(listPath, new TextEncoder().encode(appendCustomXml(list.text, list.root, xml)));
  } else if (schemaPath !== undefined) {
    // SchemaLoc precedes FileLoc in Appendix A, so insert before the existing data reference.
    const at = schemaNode?.outerStart ?? sourceChild(existing, "FileLoc")!.outerStart;
    const xml = applySourceEdits(list.text, [{ start: at, end: schemaNode?.outerEnd ?? at, value: schemaXml }]);
    entries.set(listPath, new TextEncoder().encode(xml));
  }
  if (!location) {
    const next = root.children.find(
      child =>
        child.namespace === ofdNamespace && ["Attachments", "Extensions"].includes(child.localName)
    );
    const at = next?.outerStart ?? root.closeAt;
    const tag = ofdElementName(root);
    const xml = `<${tag("CustomTags")}>/${escapeCustomXml(listPath)}</${tag("CustomTags", false)}>`;
    entries.set(
      change.documentPath,
      new TextEncoder().encode(
        applySourceEdits(base.xml.get(change.documentPath)!.text, [
          { start: at, end: at, value: xml }
        ])
      )
    );
  }
}
