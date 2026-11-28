import { describe, expect, it } from "vitest";
import { DeltaBuilder } from "../delta/builder";
import { decodeWire } from "../wire/codec";
import { chainEntries, chainEntry, chainStart, newGeneration } from "./hash";

const insert = (text: string) => new DeltaBuilder().retain(1).insert([...text].map((c) => ({ k: "c" as const, c, a: {} }))).build();

describe("log hash chain", () => {
  it("starts per generation and changes with every field of an entry", () => {
    const generation = newGeneration();
    expect(generation).toMatch(/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/u);
    expect(chainStart(generation)).not.toBe(chainStart(newGeneration()));
    const start = chainStart(generation), entry = { client: "a", seq: 1, delta: insert("x") };
    const hash = chainEntry(start, entry);
    expect(hash).toMatch(/^[\da-f]{64}$/u);
    expect(chainEntry(start, entry)).toBe(hash);
    for (const other of [{ ...entry, client: "b" }, { ...entry, seq: 2 }, { ...entry, delta: insert("y") }, { ...entry, repair: insert("z") }]) {
      expect(chainEntry(start, other)).not.toBe(hash);
    }
    expect(chainEntry(chainStart(newGeneration()), entry)).not.toBe(hash);
  });

  it("encodes entries for the wire with each entry's running hash", () => {
    const start = chainStart("g"), entries = [{ client: "a", seq: 1, delta: insert("x") }, { client: "b", seq: 4, delta: insert("y"), repair: insert("r") }];
    const chained = chainEntries(start, entries);
    expect(chained.entries.map((entry) => entry.hash)).toEqual([chainEntry(start, entries[0]!), chainEntry(chainEntry(start, entries[0]!), entries[1]!)]);
    expect(chained.hash).toBe(chained.entries[1]!.hash);
    expect(decodeWire(chained.entries[1]!.repair!)).toEqual(entries[1]!.repair);
  });
});
