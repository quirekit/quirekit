import { decodeSourceXmlText } from "../../preservation/xml/encoding";
import type { ParsedPart } from "../rules";
import { schemaByRootElement } from "../schema/manifest";
import type { StandardSchemaSet } from "../schema/set";
import type { ConformanceIssue, ConformancePartReport } from "../types";
import { parseXmlTree } from "../xml/tree";
import { validateXsdInstance } from "../xsd/validate";
import type { XsdTypedValue } from "../xsd/types";

/** OFD namespace from 7.1. */
export const ofdNamespace = "http://www.ofdspec.org/2016";

/**
 * Builds a part-level issue that has no element location.
 *
 * @param part - Package entry path.
 * @param rule - Stable rule identifier.
 * @param basis - Standard location.
 * @param message - Chinese explanation.
 * @returns The issue.
 */
function xmlIssue(part: string, rule: string, basis: string, message: string): ConformanceIssue {
  return {
    source: rule.startsWith("xsd:") ? "xsd" : "xml",
    rule,
    part,
    path: "/",
    context: rule,
    basis,
    message
  };
}

/** Outcome of checking one package entry on its own. */
export interface OFDPartInspection {
  /** Entry report, absent when the entry could not be decoded or parsed. */
  readonly report?: ConformancePartReport;
  /** Parsed OFD-namespace part for the clause rules. */
  readonly parsed?: ParsedPart;
  /** Encoding, well-formedness and structural issues. */
  readonly issues: readonly ConformanceIssue[];
  /** Typed values found by the structural check. */
  readonly values: readonly XsdTypedValue[];
}

/**
 * Decodes, parses and structurally validates one package entry.
 *
 * @param part - Package entry path.
 * @param data - Entry bytes.
 * @param schemas - Compiled appendix schemas.
 * @param cache - Earlier results keyed by path and text.
 * @returns Entry outcome.
 */
export function inspectPart(
  part: string,
  data: Uint8Array,
  schemas: StandardSchemaSet,
  cache?: Map<string, OFDPartInspection>
): OFDPartInspection {
  if (!part.toLowerCase().endsWith(".xml")) {
    return { report: { part, skipped: "非 XML 数据文件" }, issues: [], values: [] };
  }

  let text: string;

  try {
    text = decodeSourceXmlText(data, part).replace(/^\uFEFF/u, "");
  } catch {
    return {
      issues: [xmlIssue(part, "xml:encoding", "7.2 字符编码", "XML 编码不受支持、与声明冲突或字节无效")],
      values: []
    };
  }

  const key = `${part}\u0000${text}`;
  const cached = cache?.get(key);

  if (cached) {
    return cached;
  }

  const result = inspectText(part, text, schemas);
  cache?.set(key, result);
  return result;
}

/**
 * Parses and structurally validates the text of one XML entry.
 *
 * @param part - Package entry path.
 * @param text - Decoded XML text.
 * @param schemas - Compiled appendix schemas.
 * @returns Entry outcome.
 */
function inspectText(part: string, text: string, schemas: StandardSchemaSet): OFDPartInspection {
  const { root, errors } = parseXmlTree(text);
  const issues = errors.map(error => xmlIssue(part, "xml:not-well-formed", "XML 1.0", error));

  if (!root) {
    return { issues, values: [] };
  }
  if (root.namespace !== ofdNamespace) {
    return {
      report: {
        part,
        root: root.local,
        skipped: "不在 OFD 命名空间，标准不定义其结构（自定义标引或扩展数据）"
      },
      issues,
      values: []
    };
  }

  const schema =
    schemaByRootElement[root.local] === undefined ? undefined : schemas.byRoot.get(root.local);

  if (!schema) {
    return {
      report: { part, root: root.local, skipped: "标准附录 A 没有以此为根的 Schema" },
      parsed: { part, root },
      issues: [
        ...issues,
        xmlIssue(part, "xsd:root", "附录 A", `根元素 ${root.local} 不是任何附录 Schema 的全局元素`)
      ],
      values: []
    };
  }

  const result = validateXsdInstance(schema, root, part);
  return {
    report: { part, root: root.local, schema: schema.file },
    parsed: { part, root },
    issues: [...issues, ...result.issues],
    values: result.values
  };
}
