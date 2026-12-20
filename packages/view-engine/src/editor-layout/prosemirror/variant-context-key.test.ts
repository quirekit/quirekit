import { describe, expect, it } from "vitest";
import { Schema } from "@quirekit/pm";
import { readQuireTextblockVariantContextKey } from "./block-layout-signature";
import type { QuireProseMirrorBlockInputOptions } from "./block";

const schema = new Schema({ nodes: { doc: { content: "paragraph+" }, paragraph: { content: "text*" }, text: {} } });
const doc = schema.node("doc", null, [schema.node("paragraph")]);

/**
 * @param extra - Context fields of one collection.
 * @returns Fresh collection options, as every frame creates them.
 */
function options(extra: Partial<QuireProseMirrorBlockInputOptions> = {}): QuireProseMirrorBlockInputOptions {
  return { state: { doc }, width: 200, ...extra } as unknown as QuireProseMirrorBlockInputOptions;
}

describe("textblock variant context keys", () => {
  it("shares one key between table cells whose style layers are equal values", () => {
    const layer = () => ({ paragraph: { spacing: { after: 0 } }, text: { bold: true } });
    const first = readQuireTextblockVariantContextKey(options({ insideTableCell: true, tableCellStyleLayer: layer() }));
    expect(readQuireTextblockVariantContextKey(options({ insideTableCell: true, tableCellStyleLayer: layer() }))).toBe(first);
    expect(readQuireTextblockVariantContextKey(options({ insideTableCell: true, tableCellStyleLayer: { text: { italic: true } } }))).not.toBe(first);
  });

  it("keeps the key of a context used every frame while other contexts come and go", () => {
    const body = readQuireTextblockVariantContextKey(options());
    for (let frame = 0; frame < 10; frame += 1) {
      expect(readQuireTextblockVariantContextKey(options())).toBe(body);
      for (let cell = 0; cell < 400; cell += 1) {
        const size = frame * 50 + (cell % 50);
        readQuireTextblockVariantContextKey(options({ insideTableCell: true, tableCellStyleLayer: { text: { size } } }));
      }
    }
  });
});
