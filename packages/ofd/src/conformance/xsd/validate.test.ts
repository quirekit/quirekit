import { describe, expect, it } from "vitest";
import { parseXmlTree } from "../xml/tree";
import { compileXsdSchema } from "./compile";
import { checkSimpleValue } from "./simple";
import { validateXsdInstance } from "./validate";

const target = "urn:test";
const schema = compileXsdSchema("Root.xsd", new Map([
  ["Root.xsd", `<xs:schema xmlns="${target}" xmlns:xs="http://www.w3.org/2001/XMLSchema" targetNamespace="${target}"
      elementFormDefault="qualified" attributeFormDefault="unqualified">
    <xs:include schemaLocation="Types.xsd"/>
    <xs:element name="Root">
      <xs:complexType>
        <xs:sequence>
          <xs:element name="Head" type="ST_Box" minOccurs="0"/>
          <xs:element name="Item" type="CT_Item" maxOccurs="unbounded"/>
          <xs:choice minOccurs="0"><xs:element name="A"/><xs:element name="B" type="xs:int"/></xs:choice>
        </xs:sequence>
        <xs:attribute name="Version" type="xs:string" use="required" fixed="1.0"/>
      </xs:complexType>
    </xs:element>
  </xs:schema>`],
  ["Types.xsd", `<xs:schema xmlns="${target}" xmlns:xs="http://www.w3.org/2001/XMLSchema" targetNamespace="${target}"
      elementFormDefault="qualified">
    <xs:simpleType name="ST_Box"><xs:restriction base="xs:string"/></xs:simpleType>
    <xs:complexType name="CT_Base">
      <xs:sequence><xs:element name="Note" type="xs:string" minOccurs="0"/></xs:sequence>
      <xs:attribute name="ID" type="xs:unsignedInt" use="required"/>
    </xs:complexType>
    <xs:complexType name="CT_Item">
      <xs:complexContent><xs:extension base="CT_Base">
        <xs:sequence><xs:element name="Value" type="xs:double"/></xs:sequence>
        <xs:attribute name="Kind"><xs:simpleType><xs:restriction base="xs:string">
          <xs:enumeration value="a"/><xs:enumeration value="b"/></xs:restriction></xs:simpleType></xs:attribute>
      </xs:extension></xs:complexContent>
    </xs:complexType>
  </xs:schema>`]
]));

/**
 * Validates instance text against the synthetic schema.
 *
 * @param body - Children of the root element.
 * @param attributes - Root attributes.
 * @returns Rule and context of each issue.
 */
function check(body: string, attributes = `Version="1.0"`): string[] {
  const { root } = parseXmlTree(`<t:Root xmlns:t="${target}" ${attributes}>${body}</t:Root>`);
  return validateXsdInstance(schema, root!, "part.xml").issues.map(issue => `${issue.rule} ${issue.context}`);
}

describe("XSD subset interpreter", () => {
  it("accepts content that follows sequence, choice, extension and occurrence bounds", () => {
    expect(check(`<t:Head>0 0 1 1</t:Head><t:Item ID="1" Kind="a"><t:Note>n</t:Note><t:Value>1e3</t:Value></t:Item>`
      + `<t:Item ID="2"><t:Value>-0.5</t:Value></t:Item><t:B>7</t:B>`)).toEqual([]);
  });

  it("reports misplaced, missing and foreign elements with what was expected", () => {
    expect(check(`<t:Item ID="1"><t:Value>1</t:Value></t:Item><t:Head>0 0 1 1</t:Head>`))
      .toEqual(["xsd:unexpected-element Root>Head"]);
    expect(check(`<t:Head>x</t:Head>`)).toEqual(["xsd:missing-element Root>missing:Item"]);
    expect(check(`<t:Item ID="1"><t:Value>1</t:Value><t:Note>late</t:Note></t:Item>`))
      .toEqual(["xsd:unexpected-element Item>Note"]);
    expect(check(`<t:Item ID="1" xmlns:x="urn:x"><x:Value>1</x:Value></t:Item>`))
      .toEqual(["xsd:unexpected-element Item>{urn:x}Value"]);
    expect(check(`<t:Item ID="1"><t:Value>1</t:Value></t:Item><t:A/><t:B>1</t:B>`))
      .toEqual(["xsd:unexpected-element Root>B"]);
  });

  it("checks attribute presence, declaration, datatype, enumeration and fixed values", () => {
    expect(check(`<t:Item><t:Value>1</t:Value></t:Item>`)).toEqual(["xsd:missing-attribute Root/Item@ID"]);
    expect(check(`<t:Item ID="-1" Kind="c" Extra="1" xmlns:x="urn:x" x:p="1"><t:Value>1</t:Value></t:Item>`)).toEqual([
      "xsd:attribute-value Root/Item@ID",
      "xsd:attribute-value Root/Item@Kind",
      "xsd:unexpected-attribute Root/Item@Extra",
      "xsd:unexpected-attribute Root/Item@{urn:x}p"
    ]);
    expect(check(`<t:Item ID="1"><t:Value>1</t:Value></t:Item>`, `Version="2.0"`)).toEqual(["xsd:attribute-fixed /Root@Version"]);
  });

  it("checks simple element text and rejects text in element-only content", () => {
    expect(check(`<t:Item ID="1"><t:Value>1,5</t:Value></t:Item>`)).toEqual(["xsd:text-value Item/Value#text"]);
    expect(check(`stray<t:Item ID="1"><t:Value>1</t:Value></t:Item>`)).toEqual(["xsd:unexpected-text /Root#text"]);
  });

  it("returns values of named types for clause checks", () => {
    const { root } = parseXmlTree(`<Root xmlns="${target}" Version="1.0"><Head>1 2 3 4</Head><Item ID="1"><Value>1</Value></Item></Root>`);
    const values = validateXsdInstance(schema, root!, "part.xml").values;
    expect(values.map(value => [value.type, value.value])).toEqual([["ST_Box", "1 2 3 4"]]);
  });

  it("refuses schema constructs outside the interpreted subset", () => {
    expect(() => compileXsdSchema("Bad.xsd", new Map([["Bad.xsd",
      `<xs:schema xmlns:xs="http://www.w3.org/2001/XMLSchema" targetNamespace="${target}" elementFormDefault="qualified">`
        + `<xs:element name="R"><xs:complexType><xs:all><xs:element name="A"/></xs:all></xs:complexType></xs:element></xs:schema>`]])))
      .toThrow("unsupported construct xs:all");
  });

  it("follows XSD lexical spaces for built-in datatypes", () => {
    const of = (builtin: "boolean" | "date" | "dateTime" | "double" | "ID" | "int") => (value: string) =>
      checkSimpleValue({ kind: "simple", name: `xs:${builtin}`, builtin }, value) === undefined;
    expect(["true", "0", " 1 "].every(of("boolean"))).toBe(true);
    expect(of("boolean")("yes")).toBe(false);
    expect(["1", ".5", "-1e-3", "INF", "NaN"].every(of("double"))).toBe(true);
    expect(["+INF", "1,0", ""].some(of("double"))).toBe(false);
    expect(of("int")("2147483648")).toBe(false);
    expect(of("date")("2026-11-13")).toBe(true);
    expect(["2000-02-29Z", "2024-02-29-08:00", "12000-02-29"].every(of("date"))).toBe(true);
    expect(["0000-02-05", "1900-02-29", "2024-04-31+14:00", "2023-02-29Z", "2024-01-01+14:01"].some(of("date"))).toBe(false);
    expect(of("date")("2026-11-13T00:00:00")).toBe(false);
    expect(of("dateTime")("2026-11-13T10:00:00+08:00")).toBe(true);
    expect(of("dateTime")("2026-11-13 10:00:00")).toBe(false);
    expect(of("ID")("s001")).toBe(true);
    expect(of("ID")("1")).toBe(false);
  });
});
