import { expect, it } from 'vitest';
import { normalizeWordTableShading } from './normalization';

it('resolves the visible cell color while retaining the authored pattern for export', () => {
  const shade = { pattern: "pct65", color: "FF0000", fill: "000000" };
  expect(normalizeWordTableShading(shade)).toEqual({ ...shade, paintFill: "A60000" });
  expect(normalizeWordTableShading({ ...shade, pattern: "solid" })?.paintFill).toBe("FF0000");
  expect(normalizeWordTableShading({ ...shade, pattern: "clear" })?.paintFill).toBeUndefined();
  expect(normalizeWordTableShading({ ...shade, pattern: "pct65", fill: "auto" })?.paintFill).toBeUndefined();
  expect(shade).toEqual({ pattern: "pct65", color: "FF0000", fill: "000000" });
});

it('paints Word hatch patterns as page-anchored bitmaps over the average color', () => {
  const shade = { pattern: "horzStripe", color: "FF0000", fill: "0000FF" };
  const normalized = normalizeWordTableShading(shade);
  expect(normalized?.paintFill).toBe("800080");
  expect(normalized?.paintPattern).toEqual({
    rows: [0xff, 0xff, 0xff, 0xff, 0, 0, 0, 0], cellSize: 0.32, foreground: "#FF0000", background: "#0000FF"
  });
  expect(normalizeWordTableShading({ ...shade, pattern: "thinDiagStripe", color: "auto", fill: "auto" })?.paintPattern)
    .toMatchObject({ foreground: "#000000", background: "#FFFFFF" });
  expect(normalizeWordTableShading({ ...shade, pattern: "pct25" })?.paintPattern).toBeUndefined();
});
