import { describe, expect, it } from "vitest";
import { FragmentAssembler, FragmentLimitError } from "./assembler";
import { writeFrames } from "./writer";

describe("fragment layer", () => {
  it("keeps small messages whole and reassembles large ones in any order, once", () => {
    expect(writeFrames({ a: 1 }, 1024)).toEqual(['{"a":1}']);
    const message = { text: "汉字🙂".repeat(400), n: 7 };
    const frames = writeFrames(message, 1024, () => "m1");
    expect(frames.length).toBeGreaterThan(3);
    for (const frame of frames) expect(new TextEncoder().encode(frame).length).toBeLessThanOrEqual(1024);
    const assembler = new FragmentAssembler({ maxFrameBytes: 1024 });
    const order = [...frames.keys()].reverse();
    let result: unknown;
    for (const index of order) {
      const received = assembler.receive(frames[index]!);
      expect(received.ack).toEqual({ type: "fragment-ack", id: "m1", index });
      if (received.message !== undefined) result = received.message;
      if (index === order[0]) expect(assembler.receive(frames[index]!).message).toBeUndefined();
    }
    expect(result).toEqual(message);
    expect(assembler.pendingBytes).toBe(0);
    expect(assembler.receive(JSON.stringify({ type: "fragment-ack", id: "x", index: 2 })).acked).toEqual({ type: "fragment-ack", id: "x", index: 2 });
  });

  it("drops idle unfinished messages and refuses what exceeds the budget", () => {
    let now = 0;
    const assembler = new FragmentAssembler({ maxFrameBytes: 1024, maxPendingBytes: 1500, idleMs: 30_000 }, () => now);
    const frames = writeFrames({ text: "x".repeat(3000) }, 1024, () => "m2");
    assembler.receive(frames[0]!);
    expect(assembler.pendingBytes).toBeGreaterThan(0);
    now = 30_000; assembler.sweep();
    expect(assembler.pendingBytes).toBe(0);
    expect(() => { for (const frame of frames) assembler.receive(frame); }).toThrow(FragmentLimitError);
    expect(() => assembler.receive("x".repeat(2000))).toThrow(FragmentLimitError);
  });
});
