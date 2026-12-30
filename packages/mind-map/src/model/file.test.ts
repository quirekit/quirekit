import { expect, it } from "vitest";
import { createMindMapTemplate, parseMindMap, parseMindMapFile, serializeMindMap, serializeQmind } from "../index";

const document = { ...createMindMapTemplate("project"), revision: 17 };
const plain = serializeMindMap(document);

it("writes the Quire Docs single-map envelope without changing the model codec", () => {
  const file = serializeQmind(document);
  expect(file).toBe('{"format":"qmind","version":1,"mindMap":' + plain + '}');
  expect(parseMindMapFile("\uFEFF" + file, "qmind")).toEqual(document);
  expect(parseMindMapFile(file)).toEqual(document);
  expect(parseMindMapFile(plain)).toEqual(document);
  expect(() => parseMindMap(file)).toThrow();
  expect(() => parseMindMapFile(plain, "qmind")).toThrow();
});

it("rejects malformed, oversized or unsupported envelopes without a fallback", () => {
  const valid = { format: "qmind", version: 1, mindMap: document };
  for (const input of [ { ...valid, version: 2 }, { ...valid, format: "xmind" }, { ...valid, other: true },
    { ...valid, mindMap: { ...document, version: 99 } }, { format: "qmind", ...document }, { mindMap: document } ]) {
    expect(() => parseMindMapFile(JSON.stringify(input))).toThrow();
  }
  expect(() => parseMindMapFile(" ".repeat(5_000_001) + JSON.stringify(valid))).toThrow();
  expect(() => parseMindMapFile(" ".repeat(4_000_001) + plain)).toThrow();
});
