import { describe, expect, it } from "vitest";
import { strFromU8, unzipSync } from "fflate";
import { OFDDocument } from "../document/document";

/** @param doc - Independent builder. @returns Its serialized document identity. */
async function identifier(doc: OFDDocument) {
  return /<ofd:DocID>([^<]+)<\/ofd:DocID>/u.exec(strFromU8(unzipSync(await doc.save())["OFD.xml"]!))?.[1];
}

describe("document identity", () => {
  it("assigns UUIDs per creation even to identical documents, stable across editing and repeated saves", async () => {
    const a = OFDDocument.create(), b = OFDDocument.create();
    for (const doc of [a, b]) doc.addPage({ width: 210, height: 297 });
    const id = await identifier(a);
    expect(await identifier(b)).not.toBe(id);
    expect(id).toMatch(/^[a-f\d]{12}4[a-f\d]{3}[89ab][a-f\d]{15}$/u);
    expect(await a.save()).toEqual(await a.save());
    a.addPage({ width: 120, height: 210 });
    expect(await identifier(a)).toBe(id);
  });

  it("preserves the producer's explicit hexadecimal identifier", async () => {
    const documentId = "C8E68146A2504E3B96A37D3852FD4EA2";
    const doc = OFDDocument.create({ metadata: { documentId } });
    doc.addPage({ width: 120, height: 210 });
    expect(await identifier(doc)).toBe(documentId);
  });
});
