import type { ConformanceIssue } from "../types";
import type { XmlElement } from "../xml/types";

/** XML Schema built-in datatypes referenced by the OFD appendix schemas. */
export type XsdBuiltin =
  | "anyURI"
  | "base64Binary"
  | "boolean"
  | "date"
  | "dateTime"
  | "double"
  | "ID"
  | "IDREF"
  | "int"
  | "string"
  | "unsignedInt";

/** A simple type flattened to its built-in base and nearest enumeration facet. */
export interface XsdSimpleType {
  /** Type discriminator. */
  readonly kind: "simple";
  /** Declared name, or a descriptive label for anonymous types. */
  readonly name: string;
  /** Built-in datatype that supplies the lexical space. */
  readonly builtin: XsdBuiltin;
  /** Allowed literal values, when the type restricts by enumeration. */
  readonly enumerations?: readonly string[];
}

/** One attribute declaration of a complex type. */
export interface XsdAttribute {
  /** Unqualified attribute name. */
  readonly name: string;
  /** Value datatype. */
  readonly type: XsdSimpleType;
  /** Whether `use="required"`. */
  readonly required: boolean;
  /** Fixed value, when declared. */
  readonly fixed?: string;
}

/** Adjusts attribute declarations when compiling another documented profile over the verified appendix. */
export type XsdAttributeProjection = (owner: string, attributes: XsdAttribute[]) => XsdAttribute[];

/** Content allowed inside an element of a complex type. */
export type XsdContent =
  | { /** Content discriminator. */ readonly kind: "empty" }
  | {
      /** Content discriminator. */
      readonly kind: "elements";
      /** Element-only content model. */
      readonly particle: XsdParticle;
    }
  | {
      /** Content discriminator. */
      readonly kind: "simple";
      /** Text datatype. */
      readonly type: XsdSimpleType;
    }
  | { /** Content discriminator. */ readonly kind: "any" };

/** A complex type with merged base and extension declarations. */
export interface XsdComplexType {
  /** Type discriminator. */
  readonly kind: "complex";
  /** Declared name, or a descriptive label for anonymous types. */
  readonly name: string;
  /** Every attribute the type allows, including inherited ones. */
  readonly attributes: readonly XsdAttribute[];
  /** Allowed content. */
  readonly content: XsdContent;
}

/** Any type an element may have. */
export type XsdType = XsdComplexType | XsdSimpleType;

/** One element declaration; its type resolves lazily so recursive types terminate. */
export interface XsdElement {
  /** Element local name in the target namespace. */
  readonly name: string;
  /** Resolves and memoizes the element type. */
  readonly type: () => XsdType;
}

/** Occurrence bounds; `max` is `Infinity` for `unbounded`. */
export interface XsdOccurs {
  /** Minimum occurrences. */
  readonly min: number;
  /** Maximum occurrences. */
  readonly max: number;
}

/** A content-model particle. */
export type XsdParticle =
  | (XsdOccurs & {
      /** Particle discriminator. */
      readonly kind: "element";
      /** Declared element. */
      readonly element: XsdElement;
    })
  | (XsdOccurs & {
      /** Particle discriminator. */
      readonly kind: "sequence" | "choice";
      /** Nested particles. */
      readonly items: readonly XsdParticle[];
    });

/** A compiled schema rooted at one appendix file and its includes. */
export interface XsdSchema {
  /** Root schema file name, such as `Page.xsd`. */
  readonly file: string;
  /** Target namespace shared by the file and its includes. */
  readonly namespace: string;
  /** Global element declarations by local name. */
  readonly elements: ReadonlyMap<string, XsdElement>;
}

/** A lexically valid value whose declared type the body text constrains further. */
export interface XsdTypedValue {
  /** Declared type name, such as `ST_Box`, or the built-in name for identifiers. */
  readonly type: string;
  /** Built-in datatype underlying the declared type. */
  readonly builtin: XsdBuiltin;
  /** Value as written. */
  readonly value: string;
  /** Package entry path. */
  readonly part: string;
  /** Indexed element path. */
  readonly path: string;
  /** Occurrence-independent context key, such as `Layer/TextObject@Boundary`. */
  readonly context: string;
  /** Attribute name, absent for element text. */
  readonly attribute?: string;
  /** Element carrying the value. */
  readonly element: XmlElement;
  /** Ancestors from the root down to the element's parent. */
  readonly ancestors: readonly XmlElement[];
}

/** Outcome of validating one part against its appendix schema. */
export interface XsdPartResult {
  /** Structural issues in document order. */
  readonly issues: readonly ConformanceIssue[];
  /** Typed values found, in document order. */
  readonly values: readonly XsdTypedValue[];
}
