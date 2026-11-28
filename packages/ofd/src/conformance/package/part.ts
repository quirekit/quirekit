import { schemaByRootElement } from "../schema/manifest";
import type { StandardSchemaSet } from "../schema/set";
import type { ConformanceIssue, ConformanceReport } from "../types";
import { parseXmlTree } from "../xml/tree";
import { validateXsdInstance } from "../xsd/validate";
import { ofdNamespace } from "./inspect";

/**
 * Checks one XML part on its own against the appendix schema of its root element.
 *
 * Only the structural check runs: clause rules need the whole package to
 * resolve identifiers, references and locations.
 *
 * @param text - XML text of the part.
 * @param part - Name used for the part in issues.
 * @param schemas - Compiled appendix schemas.
 * @returns The part with the schema chosen for it, and its structural issues.
 */
export function inspectXmlPartConformance(
  text: string,
  part: string,
  schemas: StandardSchemaSet
): ConformanceReport {
  const { root, errors } = parseXmlTree(text);
  const issues: ConformanceIssue[] = errors.map(message => ({
    source: "xml",
    rule: "xml:not-well-formed",
    part,
    path: "/",
    context: "xml:not-well-formed",
    basis: "XML 1.0",
    message
  }));

  if (!root) {
    return { parts: [{ part, skipped: "不是格式正确的 XML" }], issues };
  }

  const schema =
    root.namespace === ofdNamespace && schemaByRootElement[root.local]
      ? schemas.byRoot.get(root.local)
      : undefined;

  if (!schema) {
    issues.push({
      source: "xsd",
      rule: "xsd:root",
      part,
      path: `/${root.local}`,
      context: "xsd:root",
      basis: "附录 A",
      message: `根元素 {${root.namespace}}${root.local} 不是任何附录 Schema 的全局元素`
    });
    return { parts: [{ part, root: root.local, skipped: "没有对应的附录 Schema" }], issues };
  }

  issues.push(...validateXsdInstance(schema, root, part).issues);
  return { parts: [{ part, root: root.local, schema: schema.file }], issues };
}
