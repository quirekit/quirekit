import { afterEach, describe, expect, it, vi } from "vitest";
import { OwnerMonitor } from "./monitor";

afterEach(() => vi.useRealTimers());

describe("owner monitor", () => {
  it.each([0, -1, 2147483648])("rejects the unsafe interval %s before creating timers", intervalMs => {
    vi.useFakeTimers();
    expect(() => new OwnerMonitor({ term: 1, intervalMs, readTerm: async () => 1 }, 1, () => undefined)).toThrow(/owner monitor/u);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("refuses to start when the first check reports another term", async () => {
    const monitor = new OwnerMonitor({ term: 1, readTerm: async () => 2 }, 1, () => undefined);
    await expect(monitor.start()).rejects.toThrow(/owner unavailable/u);
  });

  it("bounds a hanging check, aborts its signal and reports the loss once", async () => {
    vi.useFakeTimers();
    const signals: AbortSignal[] = [], lost = vi.fn();
    let call = 0;
    const readTerm = (signal: AbortSignal) => { signals.push(signal); return call++ === 0 ? Promise.resolve(1) : new Promise<number>(() => undefined); };
    const monitor = new OwnerMonitor({ term: 1, intervalMs: 50, timeoutMs: 20, readTerm }, 1, lost);
    await monitor.start();
    await vi.advanceTimersByTimeAsync(50 + 20);
    expect(signals[1]?.aborted).toBe(true); expect(lost).toHaveBeenCalledOnce();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("coalesces wake signals into one check at a time and stops cleanly", async () => {
    vi.useFakeTimers();
    let wake!: () => void, finish!: (term: number) => void;
    const unsubscribe = vi.fn();
    const readTerm = vi.fn().mockResolvedValueOnce(1).mockImplementation(() => new Promise<number>(resolve => { finish = resolve; }));
    const monitor = new OwnerMonitor({ term: 1, readTerm, subscribe: listener => { wake = listener; return unsubscribe; } }, 1, () => undefined);
    await monitor.start();
    wake(); wake(); wake();
    await vi.advanceTimersByTimeAsync(0);
    expect(readTerm).toHaveBeenCalledTimes(2);
    finish(1); await vi.advanceTimersByTimeAsync(0);
    expect(readTerm).toHaveBeenCalledTimes(3);
    monitor.stop(); expect(unsubscribe).toHaveBeenCalledOnce();
    finish(1); await vi.advanceTimersByTimeAsync(10_000);
    expect(readTerm).toHaveBeenCalledTimes(3); expect(vi.getTimerCount()).toBe(0);
  });
});
