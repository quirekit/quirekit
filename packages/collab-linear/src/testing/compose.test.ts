import { Schema } from "@quirekit/pm-model";
import { describe, expect, it } from "vitest";
import { applyToTokens } from "../delta/apply";
import { DeltaBuilder } from "../delta/builder";
import { compose } from "../delta/compose";
import { createApplicability } from "../tokens/attrs";
import type { Delta, Token } from "../types";

const schema = new Schema({
  nodes: { doc: { content: "paragraph+" }, paragraph: { content: "text*" }, text: {} },
  marks: { bold: {}, italic: {} }
});
const applies = createApplicability(schema);

/**
 * Builds a deterministic pseudo-random generator.
 *
 * @param seed - Seed.
 * @returns Generator of numbers in [0, 1).
 */
function random(seed: number): () => number {
  let state = seed;
  return () => { state = (state * 1103515245 + 12345) % 2147483648; return state / 2147483648; };
}

/**
 * Builds a random text change over a token list of characters.
 *
 * @param tokens - Base tokens.
 * @param next - Generator.
 * @returns Change.
 */
function randomChange(tokens: readonly Token[], next: () => number): Delta {
  const out = new DeltaBuilder();
  let at = 0;
  while (at < tokens.length) {
    const roll = next();
    const length = Math.min(tokens.length - at, 1 + Math.floor(next() * 3));
    if (roll < 0.3) { out.retain(length); at += length; }
    else if (roll < 0.5) { out.retain(length, next() < 0.5 ? { "m:bold": true } : { "m:italic": null, "m:bold": null }); at += length; }
    else if (roll < 0.7) { out.deleteTokens(tokens.slice(at, at + length)); at += length; }
    else out.insert([...Array(1 + Math.floor(next() * 3))].map((): Token => ({ k: "c", c: "xyz"[Math.floor(next() * 3)]!, a: next() < 0.5 ? {} : { "m:italic": true } })));
  }
  return out.build();
}

describe("composing changes", () => {
  it("equals applying the changes one after the other", () => {
    for (let seed = 1; seed <= 300; seed++) {
      const next = random(seed);
      const base: Token[] = [..."abcdefgh"].map((c) => ({ k: "c", c, a: {} }));
      const a = randomChange(base, next);
      const middle = applyToTokens(base, a, applies, "paragraph");
      const b = randomChange(middle, next);
      const expected = applyToTokens(middle, b, applies, "paragraph");
      expect(applyToTokens(base, compose(a, b, applies), applies, "paragraph"), `seed ${seed}`).toEqual(expected);
    }
  });

  it("cancels text inserted by the first change and deleted by the second", () => {
    const base: Token[] = [..."ab"].map((c) => ({ k: "c", c, a: {} }));
    const typed = new DeltaBuilder().retain(1).insert([{ k: "c", c: "x", a: {} }]).build();
    const erased = new DeltaBuilder().retain(1).deleteTokens([{ k: "c", c: "x", a: {} }]).build();
    expect(compose(typed, erased, applies).ops).toEqual([]);
    expect(applyToTokens(base, compose(typed, erased, applies), applies)).toEqual(base);
  });
});
