import { describe, expect, it } from "vitest";
import { openOFDSource } from "../../preservation";
import { namespace, sourceFixture } from "../../preservation/test-support/fixture";
import { readOFDScene } from "../index";

/**
 * @param actions - Ordered graphic targets separated from the document and page events.
 * @param audio - File location, deliberately untrusted.
 * @returns An ordinary document with two media resources, with no actual playback.
 */
function fixture(actions: readonly string[], audio = "sound.wav") {
  const ns = `xmlns:o="${namespace}"`;
  const goto = '<o:Goto><o:Dest Type="Fit" PageID="2"/></o:Goto>';
  return sourceFixture({
    "Doc/Document.xml": `<o:Document ${ns}><o:CommonData><o:MaxUnitID>9</o:MaxUnitID><o:PageArea>`
      + "<o:PhysicalBox>0 0 80 110</o:PhysicalBox></o:PageArea><o:DocumentRes>Media.xml</o:DocumentRes></o:CommonData>"
      + '<o:Pages><o:Page ID="1" BaseLoc="Pages/P1.xml"/><o:Page ID="2" BaseLoc="Pages/P2.xml"/></o:Pages>'
      + `<o:Actions><o:Action Event="DO">${goto}</o:Action></o:Actions></o:Document>`,
    "Doc/Media.xml": `<o:Res ${ns} BaseLoc="Res"><o:MultiMedias>`
      + `<o:MultiMedia ID="6" Type="Audio" Format="WAV"><o:MediaFile>${audio}</o:MediaFile></o:MultiMedia>`
      + '<o:MultiMedia ID="7" Type="Video" Format="WebM"><o:MediaFile>film.webm</o:MediaFile></o:MultiMedia></o:MultiMedias></o:Res>',
    "Doc/Res/sound.wav": "local-audio",
    "Doc/Res/film.webm": "local-video",
    "Doc/Pages/P1.xml": `<o:Page ${ns}><o:Content><o:Layer ID="3"><o:PathObject ID="4" Boundary="0 0 20 20"><o:Actions>`
      + actions.map(target => `<o:Action Event="CLICK">${target}</o:Action>`).join("")
      + "</o:Actions><o:AbbreviatedData>M 1 1 L 8 8</o:AbbreviatedData></o:PathObject></o:Layer></o:Content></o:Page>",
    "Doc/Pages/P2.xml": `<o:Page ${ns}><o:Actions><o:Action Event="PO"><o:Movie ResourceID="7"/></o:Action></o:Actions></o:Page>`
  });
}

describe("GB/T 33190 native actions", () => {
  it("keeps DO and PO scoped and reads table 57–59 defaults and precedence without executing anything", () => {
    const input = fixture(['<o:Sound ResourceID="6"/>', '<o:Sound ResourceID="6" Volume="0" Repeat="1" Synchronous="true"/>',
      '<o:Sound ResourceID="6" Volume="85" Synchronous="1"/>', '<o:Movie ResourceID="7" Operator="Pause"/>']);
    const source = openOFDSource(input), scene = readOFDScene(source);
    expect(scene.diagnostics).toEqual([]);
    const [first, second] = scene.pages;
    expect(first!.documentActions).toMatchObject([{ type: "goto", destination: { pagePath: "Doc/Pages/P2.xml" } }]);
    expect(second!.documentActions).toBeUndefined();
    expect(second!.pageActions).toMatchObject([{ type: "movie", operator: "Play", path: "Doc/Res/film.webm" }]);
    expect(first!.graphics[0]!.clickActions).toMatchObject([
      { type: "sound", volume: 100, repeat: false, synchronous: false, path: "Doc/Res/sound.wav" },
      { type: "sound", volume: 0, repeat: true, synchronous: false },
      { type: "sound", volume: 85, repeat: false, synchronous: true },
      { type: "movie", operator: "Pause", resourceId: "7" }
    ]);
    expect(source.save()).toEqual(input);
  });

  it("diagnoses invalid types, attribute values, missing and out-of-package media without widening activation", () => {
    const scene = readOFDScene(openOFDSource(fixture(['<o:Sound ResourceID="6" Volume="101"/>', '<o:Sound ResourceID="7"/>',
      '<o:Movie ResourceID="7" Operator="Replay"/>', '<o:Movie ResourceID="6"/>', '<o:Sound ResourceID="8"/>'])));
    expect(scene.pages[0]!.graphics[0]!.clickActions).toBeUndefined();
    expect(scene.diagnostics).toHaveLength(5);
    for (const location of ["https://example.invalid/a.wav", "missing.wav", "../../../bad.wav"]) {
      const missing = readOFDScene(openOFDSource(fixture(['<o:Sound ResourceID="6"/>'], location)));
      expect(missing.pages[0]!.graphics[0]!.clickActions).toBeUndefined();
      expect(missing.diagnostics.length).toBeGreaterThan(0);
    }
  });
});
