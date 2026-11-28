import { childElements } from "../xml/query";
import type { XmlElement } from "../xml/types";
import {
  attributeLabel,
  record,
  report,
  xmlnsNamespace,
  xsiNamespace,
  type ValidationContext
} from "./instance-context";
import { checkSimpleValue } from "./simple";
import type { XsdComplexType, XsdType } from "./types";

/**
 * Validates an element whose type is simple: text only, no attributes.
 *
 * @param context - Shared validation state.
 * @param element - Instance element.
 * @param type - Simple type of the text.
 * @param path - Indexed element path.
 * @param ancestors - Ancestors from the root down to the parent.
 * @param label - Parent-qualified element label.
 */
export function validateSimpleElement(
  context: ValidationContext,
  element: XmlElement,
  type: XsdType & { readonly kind: "simple" },
  path: string,
  ancestors: readonly XmlElement[],
  label: string
): void {
  for (const attribute of element.attributes) {
    if (attribute.namespace === xmlnsNamespace || attribute.namespace === xsiNamespace) {
      continue;
    }
    report(
      context,
      "xsd:unexpected-attribute",
      path,
      `${label}@${attributeLabel(attribute)}`,
      ancestors,
      `${element.local} 是简单类型 ${type.name}，不允许属性 ${attribute.qname}`,
      element
    );
  }
  for (const child of childElements(element)) {
    report(
      context,
      "xsd:unexpected-element",
      path,
      `${element.local}>${child.local}`,
      ancestors,
      `${element.local} 是简单类型 ${type.name}，不允许子元素`,
      element
    );
  }

  const text = element.children.map(child => (child.kind === "text" ? child.value : "")).join("");
  const problem = checkSimpleValue(type, text);

  if (problem) {
    report(context, "xsd:text-value", path, `${label}#text`, ancestors, problem, element);
  } else {
    record(context, type, text, path, `${label}#text`, element, ancestors);
  }
}

/**
 * Validates attribute presence, names and values.
 *
 * @param context - Shared validation state.
 * @param element - Instance element.
 * @param type - Complex type declaring the attributes.
 * @param path - Indexed element path.
 * @param ancestors - Ancestors from the root down to the parent.
 * @param label - Parent-qualified element label.
 */
export function validateAttributes(
  context: ValidationContext,
  element: XmlElement,
  type: XsdComplexType,
  path: string,
  ancestors: readonly XmlElement[],
  label: string
): void {
  const declared = new Map(type.attributes.map(attribute => [attribute.name, attribute]));
  for (const attribute of element.attributes) {
    if (attribute.namespace === xmlnsNamespace || attribute.namespace === xsiNamespace) {
      continue;
    }

    const declaration = attribute.namespace === "" ? declared.get(attribute.local) : undefined;
    const context_ = `${label}@${attributeLabel(attribute)}`;

    if (!declaration) {
      report(
        context,
        "xsd:unexpected-attribute",
        path,
        context_,
        ancestors,
        `${type.name} 没有声明属性 ${attribute.qname}`,
        element
      );
      continue;
    }

    const problem = checkSimpleValue(declaration.type, attribute.value);

    if (problem) {
      report(
        context,
        "xsd:attribute-value",
        path,
        context_,
        ancestors,
        `属性 ${attribute.local}：${problem}`,
        element
      );
    } else {
      record(
        context,
        declaration.type,
        attribute.value,
        path,
        context_,
        element,
        ancestors,
        attribute.local
      );
    }
    if (problem) {
      continue;
    }
    if (declaration.fixed !== undefined && attribute.value.trim() !== declaration.fixed) {
      report(
        context,
        "xsd:attribute-fixed",
        path,
        context_,
        ancestors,
        `属性 ${attribute.local} 必须固定为 "${declaration.fixed}"`,
        element
      );
    }
    if (declaration.type.builtin === "ID") {
      const value = attribute.value.trim();
      if (context.ids.has(value)) {
        report(
          context,
          "xsd:id-duplicate",
          path,
          context_,
          ancestors,
          `xs:ID "${value}" 在本部件内重复`,
          element
        );
      }
      context.ids.set(value, path);
    }
  }
  for (const declaration of type.attributes) {
    if (
      declaration.required &&
      !element.attributes.some(item => item.namespace === "" && item.local === declaration.name)
    ) {
      report(
        context,
        "xsd:missing-attribute",
        path,
        `${label}@${declaration.name}`,
        ancestors,
        `${element.local} 缺少必选属性 ${declaration.name}`,
        element
      );
    }
  }
}
