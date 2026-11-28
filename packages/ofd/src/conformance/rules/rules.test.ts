import { describe, expect, it } from "vitest";
import { parseXmlTree } from "../xml/tree";
import { documentOf, resolveLocation } from "./context";
import { pathDataProblem } from "./path";

describe("clause rule helpers", () => {
  it("parses abbreviated path data by the operand counts of table 36", () => {
    expect(pathDataProblem("M 0 0 L 1 1 Q 1 2 3 4 B 1 2 3 4 5 6 A 1 1 0 1 0 5 5 C S 0 0")).toBeUndefined();
    expect(pathDataProblem("M 0 0 L 1")).toContain("操作符 L 需要 2 个数值操作数");
    expect(pathDataProblem("M 0 0 Z")).toContain("\"Z\" 不是表 36 定义的操作符");
    expect(pathDataProblem("A 1 1 0 2 0 5 5")).toContain("large 与 sweep");
  });

  it("resolves package locations relative to a base directory or the package root", () => {
    expect(resolveLocation("Doc_0", "Pages/Page_0/Content.xml")).toBe("Doc_0/Pages/Page_0/Content.xml");
    expect(resolveLocation("Doc_0/Res", "../Fonts/a.otf")).toBe("Doc_0/Fonts/a.otf");
    expect(resolveLocation("Doc_0", "/Doc_0/Document.xml")).toBe("Doc_0/Document.xml");
    expect(resolveLocation("", "../escape")).toBeUndefined();
  });

  it("assigns parts to the most specific document directory", () => {
    expect(documentOf(["Doc_0", "Doc_0/Sub"], "Doc_0/Sub/Document.xml")).toBe("Doc_0/Sub");
    expect(documentOf(["Doc_0"], "OFD.xml")).toBeUndefined();
  });

  it("decodes entities and character references and reports undeclared prefixes", () => {
    const { root, errors } = parseXmlTree(`<a:R xmlns:a="urn:a" v="1 &amp; 2">&#x20;x&#20013;<![CDATA[&lt;]]><b:C/></a:R>`);
    expect(root?.attributes.find(attribute => attribute.local === "v")?.value).toBe("1 & 2");
    expect(root?.children[0]).toEqual({ kind: "text", value: " x中" });
    expect(root?.children[1]).toEqual({ kind: "text", value: "&lt;" });
    expect(errors).toEqual(["前缀 \"b\" 未声明命名空间（b:C）"]);
  });
});
