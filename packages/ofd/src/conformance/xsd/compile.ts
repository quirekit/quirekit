import { attributeValue, childElements } from "../xml/query";
import { parseXmlTree } from "../xml/tree";
import type { XmlElement } from "../xml/types";
import { assertSupported, extendContent, only, required, xsdNamespace } from "./schema-nodes";
import type {
  XsdAttribute,
  XsdAttributeProjection,
  XsdBuiltin,
  XsdComplexType,
  XsdContent,
  XsdElement,
  XsdParticle,
  XsdSchema,
  XsdSimpleType,
  XsdType
} from "./types";

const builtins = new Set<XsdBuiltin>([
  "anyURI",
  "base64Binary",
  "boolean",
  "date",
  "dateTime",
  "double",
  "ID",
  "IDREF",
  "int",
  "string",
  "unsignedInt"
]);

/** The `xs:anyType` content: any attributes, any children. */
const anyType: XsdComplexType = {
  kind: "complex",
  name: "xs:anyType",
  attributes: [],
  content: { kind: "any" }
};

/**
 * Compiles one appendix schema file and its includes into an instance-validation model.
 *
 * Only the XSD subset used by the GB/T 33190-2016 appendix is interpreted. Any
 * other construct throws instead of being ignored, so an unsupported schema can
 * never make an instance look valid.
 *
 * @param rootFile - File name of the root schema, such as `Page.xsd`.
 * @param files - Schema texts by file name, including every included file.
 * @param projectAttributes - Profile-specific projection of verified attribute declarations, when supplied.
 * @returns Compiled schema with its global element declarations.
 * @throws Error when a file is missing, malformed, or uses an unsupported construct.
 */
export function compileXsdSchema(rootFile: string, files: ReadonlyMap<string, string>, projectAttributes?: XsdAttributeProjection): XsdSchema {
  const named = new Map<string, XmlElement>();
  const globals = new Map<string, XmlElement>();
  let namespace: string | undefined;
  const loaded = new Set<string>();

  // Phase 1: load the include closure and index top-level declarations by name.
  const load = (file: string): void => {
    if (loaded.has(file)) {
      return;
    }

    loaded.add(file);
    const text = files.get(file);

    if (text === undefined) {
      throw new Error(`Schema file ${file} is missing.`);
    }

    const { root, errors } = parseXmlTree(text);

    if (!root || errors.length > 0) {
      throw new Error(`Schema file ${file} is not well-formed: ${errors.join("; ")}`);
    }
    if (root.namespace !== xsdNamespace || root.local !== "schema") {
      throw new Error(`${file} is not an XML Schema.`);
    }

    assertSupported(root, file);
    const target = attributeValue(root, "targetNamespace") ?? "";

    if (namespace !== undefined && namespace !== target) {
      throw new Error(`${file} changes the target namespace.`);
    }

    namespace = target;

    if (attributeValue(root, "elementFormDefault") !== "qualified") {
      throw new Error(`${file} must qualify local elements.`);
    }
    for (const child of childElements(root)) {
      const name = attributeValue(child, "name");
      if (child.local === "include") {
        load(attributeValue(child, "schemaLocation") ?? "");
      } else if (child.local === "element" && name) {
        globals.set(name, child);
      } else if ((child.local === "complexType" || child.local === "simpleType") && name) {
        if (named.has(name)) {
          throw new Error(`Type ${name} is declared twice.`);
        }
        named.set(name, child);
      }
    }
  };
  load(rootFile);

  // Phase 2: resolve types lazily; named types are memoized so recursion terminates.
  const memo = new Map<string, XsdType>();
  const resolveRef = (ref: string): XsdType => {
    if (ref === "xs:anyType") {
      return anyType;
    }
    if (ref.startsWith("xs:")) {
      const local = ref.slice(3);
      if (local === "anySimpleType") {
        return { kind: "simple", name: ref, builtin: "string" };
      }
      if (!builtins.has(local as XsdBuiltin)) {
        throw new Error(`Built-in type ${ref} is not supported.`);
      }
      return { kind: "simple", name: ref, builtin: local as XsdBuiltin };
    }
    if (ref.includes(":")) {
      throw new Error(`Type reference ${ref} uses an unexpected prefix.`);
    }

    const cached = memo.get(ref);

    if (cached) {
      return cached;
    }

    const node = named.get(ref);

    if (!node) {
      throw new Error(`Type ${ref} is not declared.`);
    }

    const type = node.local === "simpleType" ? compileSimple(node, ref) : compileComplex(node, ref);
    memo.set(ref, type);
    return type;
  };
  const resolveSimple = (ref: string): XsdSimpleType => {
    const type = resolveRef(ref);
    if (type.kind !== "simple") {
      throw new Error(`Type ${ref} is not a simple type.`);
    }
    return type;
  };

  const compileSimple = (node: XmlElement, name: string): XsdSimpleType => {
    const restriction = only(node, "restriction");
    const base = resolveSimple(required(restriction, "base"));
    const values = childElements(restriction)
      .filter(child => child.local === "enumeration")
      .map(child => required(child, "value"));
    return values.length > 0
      ? { kind: "simple", name, builtin: base.builtin, enumerations: values }
      : {
          kind: "simple",
          name,
          builtin: base.builtin,
          ...(base.enumerations ? { enumerations: base.enumerations } : {})
        };
  };

  const compileAttributes = (node: XmlElement, owner: string): XsdAttribute[] => {
    const attributes = childElements(node).filter(child => child.local === "attribute").map(child => {
        const name = required(child, "name");
        const ref = attributeValue(child, "type");
        const inline = childElements(child).find(item => item.local === "simpleType");
        const type = ref
          ? resolveSimple(ref)
          : inline
            ? compileSimple(inline, `${owner}@${name}`)
            : { kind: "simple" as const, name: "xs:anySimpleType", builtin: "string" as const };
        const fixed = attributeValue(child, "fixed");
        return {
          name,
          type,
          required: attributeValue(child, "use") === "required",
          ...(fixed !== undefined ? { fixed } : {})
        };
      });
    return projectAttributes?.(owner, attributes) ?? attributes;
  };

  const compileParticle = (node: XmlElement, owner: string): XsdParticle => {
    const min = Number(attributeValue(node, "minOccurs") ?? "1");
    const maxText = attributeValue(node, "maxOccurs") ?? "1";
    const max = maxText === "unbounded" ? Number.POSITIVE_INFINITY : Number(maxText);

    if (node.local === "element") {
      return { kind: "element", min, max, element: declareElement(node, owner) };
    }
    if (node.local !== "sequence" && node.local !== "choice") {
      throw new Error(`Unexpected particle ${node.local} in ${owner}.`);
    }

    const items = childElements(node)
      .filter(child => child.local !== "annotation")
      .map(child => compileParticle(child, owner));
    return { kind: node.local, min, max, items };
  };

  const compileComplex = (node: XmlElement, name: string): XsdComplexType => {
    if (attributeValue(node, "mixed") === "true") {
      throw new Error(`Mixed content in ${name} is not supported.`);
    }

    const complexContent = childElements(node).find(child => child.local === "complexContent");
    const simpleContent = childElements(node).find(child => child.local === "simpleContent");

    if (complexContent) {
      const extension = only(complexContent, "extension");
      const base = resolveRef(required(extension, "base"));

      if (base.kind !== "complex") {
        throw new Error(`${name} extends a simple type through complexContent.`);
      }

      const own = particleOf(extension, name);
      return {
        kind: "complex",
        name,
        attributes: [...base.attributes, ...compileAttributes(extension, name)],
        content: extendContent(base.content, own, name)
      };
    }
    if (simpleContent) {
      const extension = only(simpleContent, "extension");
      const base = resolveRef(required(extension, "base"));
      const textType =
        base.kind === "simple"
          ? base
          : base.content.kind === "simple"
            ? base.content.type
            : undefined;

      if (!textType) {
        throw new Error(`${name} has simple content over a non-simple base.`);
      }

      const inherited = base.kind === "complex" ? base.attributes : [];
      return {
        kind: "complex",
        name,
        attributes: [...inherited, ...compileAttributes(extension, name)],
        content: { kind: "simple", type: textType }
      };
    }

    const particle = particleOf(node, name);
    return {
      kind: "complex",
      name,
      attributes: compileAttributes(node, name),
      content: particle ? { kind: "elements", particle } : { kind: "empty" }
    };
  };

  const particleOf = (node: XmlElement, owner: string): XsdParticle | undefined => {
    const group = childElements(node).find(
      child => child.local === "sequence" || child.local === "choice"
    );
    return group ? compileParticle(group, owner) : undefined;
  };

  const declareElement = (node: XmlElement, owner: string): XsdElement => {
    const name = required(node, "name");
    let resolved: XsdType | undefined;
    return {
      name,
      type: () => {
        if (resolved) {
          return resolved;
        }

        const ref = attributeValue(node, "type");
        const complex = childElements(node).find(child => child.local === "complexType");
        const simple = childElements(node).find(child => child.local === "simpleType");
        resolved = ref
          ? resolveRef(ref)
          : complex
            ? compileComplex(complex, `${owner}/${name}`)
            : simple
              ? compileSimple(simple, `${owner}/${name}`)
              : anyType;
        return resolved;
      }
    };
  };

  const elements = new Map(
    [...globals].map(([name, node]) => [name, declareElement(node, rootFile)] as const)
  );
  return { file: rootFile, namespace: namespace ?? "", elements };
}
