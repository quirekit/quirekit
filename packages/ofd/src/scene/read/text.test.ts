import { strToU8 } from "fflate";
import { expect, it } from "vitest";
import { parseSourceXml } from "../../preservation/xml/parse";
import { readSceneTextCodes } from "./text";

/** @param codes - TextCode elements. @returns The parsed TextObject. */
const textObject = (codes: string) => parseSourceXml(strToU8(`<ofd:TextObject xmlns:ofd="http://www.ofdspec.org/2016" ID="1" Boundary="0 0 10 10" Font="2" Size="3">${codes}</ofd:TextObject>`), "Content.xml").root;

it("takes a coordinate the first TextCode omits as 0 and carries coordinates forward", () => {
  expect(readSceneTextCodes(textObject(`<ofd:TextCode X="-17.76">1</ofd:TextCode><ofd:TextCode Y="4">2</ofd:TextCode>`)))
    .toEqual([{ text: "1", x: -17.76, y: 0 }, { text: "2", x: -17.76, y: 4 }]);
});
