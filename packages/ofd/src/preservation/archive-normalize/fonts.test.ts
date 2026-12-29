import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { subsetOFDArchiveFont } from "../../text/font-subset/archive";
import { validateSfntTableDirectory } from "../../text/font-subset/sfnt";
import { bindOFDArchiveFonts } from "./fonts";

const regular = readFileSync(new URL("../../../node_modules/@embedpdf/fonts-sc/fonts/NotoSansHans-Regular.otf", import.meta.url));
const bold = readFileSync(new URL("../../../node_modules/@embedpdf/fonts-sc/fonts/NotoSansHans-Bold.otf", import.meta.url));
const resource = "Doc_0/PublicRes.xml";

/**
 * Bind a missing font to an ordinary OFD resource without rewriting the declaration.
 * @param name - FontName in the original resource.
 * @param data - Provider-supplied program.
 * @returns The amended resource and its font file.
 */
function bind(name: string, data: Uint8Array) {
  const xml = '<ofd:Res xmlns:ofd="http://www.ofdspec.org/2016" BaseLoc="Res"><ofd:Fonts>'
    + `<ofd:Font ID="7" FontName="${name}"/></ofd:Fonts></ofd:Res>`;
  const entries = new Map([[resource, new TextEncoder().encode(xml)]]);
  const result = bindOFDArchiveFonts(entries, [resource], new Map([["7", data]]));
  expect(new TextDecoder().decode(entries.get(resource))).toBe(xml);
  return result;
}

describe("archive binding of the editor's Noto Sans Hans regular face", () => {
  it("keeps the original catalog declaration and the complete physical program", () => {
    const bound = bind("Noto Sans Hans", regular);
    const xml = new TextDecoder().decode(bound.get(resource));
    expect(xml).toContain('ID="7" FontName="Noto Sans Hans"');
    expect(xml).toContain(">/ArchiveFonts/Font-7.otf</ofd:FontFile>");
    expect(regular.equals(bound.get("ArchiveFonts/Font-7.otf")!)).toBe(true);
  });

  it("rejects a different program even if it retains all the same name records", async () => {
    const subset = await subsetOFDArchiveFont(regular, new Set([0x41]), new Set());
    expect(subset.length).toBeLessThan(regular.length);
    expect(validateSfntTableDirectory(subset).get("name")).toEqual(
      new Uint8Array(validateSfntTableDirectory(regular).get("name")!)
    );
    expect(() => bind("Noto Sans Hans", subset)).toThrow("字型名称");
  });

  it("never infers a different weight, a similar alias or a Song family", () => {
    expect(() => bind("Noto Sans Hans", bold)).toThrow("字型名称");
    expect(() => bind("Noto Sans Hans SC", regular)).toThrow("字型名称");
    expect(() => bind("宋体", regular)).toThrow("字型名称");
  });
});
