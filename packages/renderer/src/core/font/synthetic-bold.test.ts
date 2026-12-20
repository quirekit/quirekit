import { describe, expect, it } from "vitest";
import { resolveQuireSyntheticBold, resolveQuireSyntheticBoldAdvance, resolveQuireSyntheticBoldLineWidth } from "./synthetic-bold";
import { probeDocument } from "../../../test-support/synthetic-bold/probe";

describe("synthetic bold", () => {
  it("paints a weak browser bold at regular weight with the word-processor outline", () => {
    expect(resolveQuireSyntheticBold('bold 14px "仿宋_probe_a"', { ownerDocument: probeDocument({ bold: 1.04, outlined: 1.3 }), pixelRatio: 1 }))
      .toEqual({ font: '14px "仿宋_probe_a"', lineWidth: 0.16 + 14 / 50 });
  });

  it("replaces a browser bold stronger than Word with the same outline", () => {
    expect(resolveQuireSyntheticBold('bold 48px "仿宋_probe_b"', { ownerDocument: probeDocument({ bold: 1.4, outlined: 1.3 }), pixelRatio: 2 }))
      .toEqual({ font: '48px "仿宋_probe_b"', lineWidth: 0.16 + 48 / 50 });
  });

  it("keeps designed bold faces and regular text", () => {
    const widened = probeDocument({ bold: 1.17, outlined: 1.3, advance: 1.01 });
    expect(resolveQuireSyntheticBold('bold 14px "宋体_probe_c"', { ownerDocument: widened, pixelRatio: 1 })).toBeUndefined();
    const monospace = probeDocument({ bold: 1.8, outlined: 1.3 });
    expect(resolveQuireSyntheticBold('bold 14px "等宽_probe_d"', { ownerDocument: monospace, pixelRatio: 1 })).toBeUndefined();
    expect(resolveQuireSyntheticBold('14px "仿宋_probe_e"', { ownerDocument: widened, pixelRatio: 1 })).toBeUndefined();
  });

  it("probes at device pixels and caches per pixel ratio", () => {
    const fonts: string[] = [];
    const document = probeDocument({ bold: 1.04, outlined: 1.3 }, fonts);
    expect(resolveQuireSyntheticBold('600 12px "宋体_probe_f"', { ownerDocument: document, pixelRatio: 2 })?.font).toBe('12px "宋体_probe_f"');
    expect(fonts).toEqual(['600 24px "宋体_probe_f"', '24px "宋体_probe_f"']);
    resolveQuireSyntheticBold('600 12px "宋体_probe_f"', { ownerDocument: document, pixelRatio: 2 });
    expect(fonts).toHaveLength(2);
    resolveQuireSyntheticBold('600 12px "宋体_probe_f"', { ownerDocument: document, pixelRatio: 1 });
    expect(fonts).toHaveLength(4);
  });

  it("treats a shorthand the font set cannot parse as settled instead of throwing", () => {
    const document = probeDocument({ bold: 1.04, outlined: 1.3 });
    (document as unknown as { fonts: { check: () => boolean } }).fonts.check = () => { throw new SyntaxError("Could not resolve font"); };
    expect(resolveQuireSyntheticBold("bold 14px 仿宋_probe_j;仿宋", { ownerDocument: document, pixelRatio: 1 })?.font).toBe("14px 仿宋_probe_j;仿宋");
  });

  it("matches Word's outline width from its PDF output", () => {
    // 10.5pt and 36pt bold SimSun: Word strokes 0.33pt and 0.84pt.
    expect(resolveQuireSyntheticBoldLineWidth(14) * 0.75).toBeCloseTo(0.33, 2);
    expect(resolveQuireSyntheticBoldLineWidth(48) * 0.75).toBeCloseTo(0.84, 2);
  });
});

describe("synthetic bold advance", () => {
  it("widens glyphs by Word's 1/51 of the size only when bold is synthesized", () => {
    // Word's PDF tracks 10.5pt bold SimSun 0.0194em wider than regular text.
    expect(resolveQuireSyntheticBoldAdvance('bold 14px "宋体_probe_g"', { ownerDocument: probeDocument({ bold: 1.04, outlined: 1.3 }), pixelRatio: 1 }))
      .toBeCloseTo(14 / 51, 6);
    const designed = probeDocument({ bold: 1.17, outlined: 1.3, advance: 1.01 });
    expect(resolveQuireSyntheticBoldAdvance('bold 14px "黑体_probe_h"', { ownerDocument: designed, pixelRatio: 1 })).toBeUndefined();
    expect(resolveQuireSyntheticBoldAdvance('14px "宋体_probe_i"', { ownerDocument: designed, pixelRatio: 1 })).toBeUndefined();
  });
});
