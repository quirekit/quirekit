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
