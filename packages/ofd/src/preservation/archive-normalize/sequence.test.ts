import { describe, expect, it } from "vitest";
import { ofdNamespace, parseSourceXml } from "../xml/parse";
import { normalizeArchiveNamespace } from "./sequence";

/** @param text - Structural XML for the candidate. @returns Its lexical tree. */
function parse(text: string) {
  return parseSourceXml(new TextEncoder().encode(text), "Page.xml");
}

describe("archive namespace projection", () => {
  it("standardizes aliases and default namespaces without rewriting text, comments, payloads or attribute values", () => {
    const data = '<!--<d:TextCode/>--><TextCode X="0"><![CDATA[<d:TextCode/>]]></TextCode>';
    const original = `<d:Page xmlns:d="${ofdNamespace}" xmlns="http://www.ofdspec.org" Name="d:Page"><Content>` +
      data + '<d:Layer/><n:Private xmlns:n="urn:private">d:Page</n:Private></Content></d:Page>';
    const normalized = normalizeArchiveNamespace(parse(original))!;
    expect(normalized).toBe(`<ofd:Page xmlns:d="${ofdNamespace}" xmlns="${ofdNamespace}" Name="d:Page" xmlns:ofd="${ofdNamespace}"><ofd:Content>` +
      '<!--<d:TextCode/>--><ofd:TextCode X="0"><![CDATA[<d:TextCode/>]]></ofd:TextCode>' +
      '<ofd:Layer/><n:Private xmlns:n="urn:private">d:Page</n:Private></ofd:Content></ofd:Page>');
    expect(normalizeArchiveNamespace(parse(normalized))).toBeUndefined();
  });

  it("does not overwrite a conflicting ofd binding", () => {
    const xml = parse(`<d:Page xmlns:d="${ofdNamespace}"><d:Content xmlns:ofd="urn:other"/></d:Page>`);
    expect(normalizeArchiveNamespace(xml)).toBeUndefined();
  });
});
