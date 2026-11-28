import { childElements } from "../xml/query";
import type { XmlElement } from "../xml/types";
import { validateAttributes, validateSimpleElement } from "./attributes";
import { matchContent } from "./content";
import { partResult, record, report, type ValidationContext } from "./instance-context";
import { checkSimpleValue } from "./simple";
import type { XsdComplexType, XsdElement, XsdPartResult, XsdSchema, XsdType } from "./types";

/**
 * Validates one XML part against a compiled appendix schema.
 *
 * @param schema - Compiled schema whose global elements may be the root.
 * @param root - Parsed root element of the part.
 * `xs:IDREF` values are returned rather than resolved: the appendix declares
 * `GotoA@AttachID` as `xs:IDREF` although the attachment `xs:ID` lives in
 * another part, so references resolve across the package instead.
 *
 * @param schema - Compiled schema whose global elements may be the root.
 * @param root - Parsed root element of the part.
 * @param part - Package entry path, used in issues.
 * @returns Issues in document order and the typed values found.
 */
export function validateXsdInstance(
  schema: XsdSchema,
  root: XmlElement,
  part: string
): XsdPartResult {
  const context: ValidationContext = { schema, part, issues: [], ids: new Map(), values: [] };
  const declaration =
    root.namespace === schema.namespace ? schema.elements.get(root.local) : undefined;

  if (!declaration) {
    report(
      context,
      "xsd:root",
      `/${root.local}`,
      `#root>${root.local}`,
      [],
      `根元素 {${root.namespace}}${root.local} 不是 ${schema.file} 声明的全局元素`,
      root
    );
    return partResult(context);
  }

  validateElement(context, root, declaration.type(), `/${root.local}`, []);
  return partResult(context);
}

/**
 * Validates one element against its declared type and recurses into children.
 *
 * @param context - Shared validation state.
 * @param element - Instance element.
 * @param type - Declared type.
 * @param path - Indexed element path.
 * @param ancestors - Ancestors from the root down to the parent.
 */
function validateElement(
  context: ValidationContext,
  element: XmlElement,
  type: XsdType,
  path: string,
  ancestors: readonly XmlElement[]
): void {
  const parent = ancestors.at(-1)?.local ?? "";
  const label = `${parent}/${element.local}`;

  if (type.kind === "simple") {
    validateSimpleElement(context, element, type, path, ancestors, label);
    return;
  }
  if (type.content.kind === "any") {
    return;
  }

  validateAttributes(context, element, type, path, ancestors, label);
  const children = childElements(element);

  if (type.content.kind === "simple" || type.content.kind === "empty") {
    for (const child of children) {
      report(
        context,
        "xsd:unexpected-element",
        `${path}/${child.local}`,
        `${element.local}>${child.local}`,
        ancestors,
        `${type.name} 不允许子元素 ${child.local}`,
        element
      );
    }

    const text = element.children.map(child => (child.kind === "text" ? child.value : "")).join("");

    if (type.content.kind === "simple") {
      const problem = checkSimpleValue(type.content.type, text);
      if (problem) {
        report(context, "xsd:text-value", path, `${label}#text`, ancestors, problem, element);
      } else {
        record(context, type.content.type, text, path, `${label}#text`, element, ancestors);
      }
    } else if (text.trim() !== "") {
      report(
        context,
        "xsd:unexpected-text",
        path,
        `${label}#text`,
        ancestors,
        `${type.name} 不允许文字内容`,
        element
      );
    }
    return;
  }
  for (const child of element.children) {
    if (child.kind === "text" && child.value.trim() !== "") {
      report(
        context,
        "xsd:unexpected-text",
        path,
        `${label}#text`,
        ancestors,
        `${type.name} 只允许子元素，不允许文字内容`,
        element
      );
      break;
    }
  }

  const names = children.map(child =>
    child.namespace === context.schema.namespace
      ? child.local
      : `{${child.namespace}}${child.local}`
  );
  const match = matchContent(type.content.particle, names);
  const lineage = [...ancestors, element];
  const indexes = new Map<string, number>();
  const childPaths = children.map(child => {
    const index = (indexes.get(child.local) ?? 0) + 1;
    indexes.set(child.local, index);
    return `${path}/${child.local}[${index}]`;
  });

  if (!match.ok) {
    const expected = match.expected.length > 0 ? match.expected.join("、") : "（无）";
    if (match.index < children.length) {
      report(
        context,
        "xsd:unexpected-element",
        childPaths[match.index]!,
        `${element.local}>${names[match.index]}`,
        ancestors,
        `${element.local} 中此处不应出现 ${names[match.index]}，期望：${expected}`,
        element
      );
    } else {
      report(
        context,
        "xsd:missing-element",
        path,
        `${element.local}>missing:${match.expected.join("|")}`,
        ancestors,
        `${element.local} 缺少必需的子元素，期望：${expected}`,
        element
      );
    }
  }
  // Children are still validated by name so one ordering error does not hide nested ones.
  children.forEach((child, index) => {
    const declaration = match.ok
      ? match.declarations[index]
      : declarationByName(type, names[index]!);
    if (declaration) {
      validateElement(context, child, declaration.type(), childPaths[index]!, lineage);
    }
  });
}

/**
 * Finds the declaration for a child name anywhere in a type's content model.
 *
 * @param type - Complex type with element content.
 * @param name - Child element name.
 * @returns The declaration, or undefined for names the model does not allow.
 */
function declarationByName(type: XsdComplexType, name: string): XsdElement | undefined {
  if (type.content.kind !== "elements") {
    return undefined;
  }

  const stack = [type.content.particle];

  while (stack.length > 0) {
    const particle = stack.pop()!;
    if (particle.kind === "element") {
      if (particle.element.name === name) {
        return particle.element;
      }
    } else {
      stack.push(...particle.items);
    }
  }
  return undefined;
}
