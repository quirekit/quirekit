import { strToU8, zipSync } from "fflate";

/** Standard namespace shared by independently authored input fixtures. */
export const namespace = "http://www.ofdspec.org/2016";

/**
 * Builds an external-style archive with lexical details a writer must preserve.
 * @param replacements - Optional entry replacements, including extra entries.
 * @returns ZIP bytes with comments, unusual prefixes, and an opaque extension.
 */
export function sourceFixture(replacements: Record<string, string> = {}): Uint8Array {
  const entries = {
    "OFD.xml": `<o:OFD xmlns:o="${namespace}" Version="1.0" DocType="OFD"><o:DocBody><o:DocRoot>/Doc/Document.xml</o:DocRoot></o:DocBody></o:OFD>`,
    "Doc/Document.xml": `<o:Document xmlns:o="${namespace}"><o:CommonData><o:MaxUnitID>6</o:MaxUnitID></o:CommonData><o:Pages><o:Page ID="1" BaseLoc="Pages/P1.xml"/></o:Pages></o:Document>`,
    "Doc/Pages/P1.xml": `\uFEFF<?xml version="1.0" encoding="UTF-8"?>\r\n<p:Page xmlns:p="${namespace}" xmlns:e="urn:example">\r\n<!-- preserve > and 字 -->\r\n<p:Content><p:Layer ID="2"><p:PathObject ID="3" Boundary='10.00 20 30.123456789 40' e:note="a &gt; b"><p:AbbreviatedData>M 0 0 L 5 5</p:AbbreviatedData><e:Data><![CDATA[<p:PathObject ID="99"/>]]></e:Data></p:PathObject><p:PageBlock ID="4"><p:ImageObject ID="5" Boundary="60 70 8 9" ResourceID="6"/></p:PageBlock><e:ImageObject ID="99" Boundary="0 0 1 1"/></p:Layer></p:Content></p:Page>`,
    "Doc/opaque.xml": "<business secret='preserve'>原文</business>",
    "Doc/blob.bin": "opaque bytes\u0000\u0001",
    "empty/": "",
    ...replacements
  };
  return zipSync(Object.fromEntries(Object.entries(entries).map(([path, value]) =>
    [path, [strToU8(value), { mtime: new Date(2020, 0, 2), level: 0 }]]
  )));
}
