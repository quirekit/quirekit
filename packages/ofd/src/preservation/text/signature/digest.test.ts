import { expect, it } from "vitest";
import type { OFDSourceObject } from "../../types";
import { matchesOFDSourceSignature, ofdCompactSourceSignature, ofdEvidenceDigest } from "./digest";

const object = { key: "k", id: "1", kind: "TextObject", boundary: { x: 1, y: 2, width: 30, height: 5 }, ctm: [1, 0, 0, 1, 0, 0],
  text: { fontId: "3", size: 4, codes: [{ text: "甲乙", x: 0, y: 4, deltaX: [4] }], appearance: {} } } as unknown as OFDSourceObject;

it("keeps signatures short, ignores only the boundary for body regions and accepts older evidence JSON", () => {
  const signature = ofdCompactSourceSignature(object), moved = { ...object, boundary: { ...object.boundary, y: 50 } } as OFDSourceObject;
  const edited = { ...object, text: { ...object.text!, codes: [{ text: "甲丙", x: 0, y: 4, deltaX: [4] }] } } as OFDSourceObject;
  expect(signature.length).toBeLessThan(60);
  expect(matchesOFDSourceSignature(signature, object, false)).toBe(true);
  expect(matchesOFDSourceSignature(signature, moved, false)).toBe(false);
  expect(matchesOFDSourceSignature(signature, moved, true)).toBe(true);
  expect(matchesOFDSourceSignature(signature, edited, true)).toBe(false);
  const legacy = JSON.stringify([object.boundary, object.ctm, object.text!.fontId, object.text!.size, object.text!.codes, object.text!.appearance]);
  expect(matchesOFDSourceSignature(legacy, object, false)).toBe(true);
  expect(matchesOFDSourceSignature(legacy, moved, true)).toBe(true);
  expect(matchesOFDSourceSignature(legacy, edited, true)).toBe(false);
});

it("accepts WPS-style decimal shortening and omitted text defaults, but rejects visible changes", () => {
  const original = { ...object, boundary: { ...object.boundary, height: 6.349999999994 }, text: { ...object.text!, size: 4.2333333333,
    codes: [{ text: "甲乙", x: 1.215833333333, y: 4.2333333333, deltaX: [4.2333333333] }],
    appearance: JSON.stringify([[["Font", "3"], ["Fill", "true"], ["Stroke", "false"], ["Weight", "400"], ["Italic", "false"]], []]) } };
  const rewritten = { ...object, boundary: { ...object.boundary, height: 6.35 }, text: { ...original.text, size: 4.2333,
    codes: [{ text: "甲乙", x: 1.2158, y: 4.2333, deltaX: [4.2333] }], appearance: JSON.stringify([[["Font", "3"]], []]) } };
  const signature = ofdCompactSourceSignature(original);
  expect(matchesOFDSourceSignature(signature, rewritten, false)).toBe(true);
  expect(matchesOFDSourceSignature(signature, { ...rewritten, text: { ...rewritten.text, size: 4.3 } }, false)).toBe(false);
  expect(matchesOFDSourceSignature(signature, { ...rewritten, text: { ...rewritten.text, appearance: JSON.stringify([[["Font", "3"], ["Italic", "true"]], []]) } }, false)).toBe(false);
  const fields = [original.ctm, original.text.fontId, original.text.size, original.text.codes, original.text.appearance];
  expect(matchesOFDSourceSignature(JSON.stringify([original.boundary, ...fields]), rewritten, false)).toBe(true);
  const v2 = `v2:${ofdEvidenceDigest(JSON.stringify(fields))}:${ofdEvidenceDigest(JSON.stringify(original.boundary))}`;
  expect(matchesOFDSourceSignature(v2, original, false)).toBe(true);
  expect(matchesOFDSourceSignature(v2, rewritten, false)).toBe(false);
});
