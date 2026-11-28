import { afterEach, describe, expect, it, vi } from "vitest";
import { RoomRuntime } from "./runtime";
import type { RoomRefusal } from "./types";

afterEach(() => vi.useRealTimers());

/** @returns A deferred value the test settles by hand. */
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(done => { resolve = done; });
  return { promise, resolve };
}

const refuse = (reason: RoomRefusal, admitted: boolean) => `${reason}${admitted ? "-queued" : ""}`;

describe("room runtime", () => {
  it("runs admitted work one at a time in admission order and drains", async () => {
    const runtime = new RoomRuntime<number>({}, 1), order: string[] = [];
    const first = deferred<void>();
    const a = runtime.admit(1, async () => { order.push("a-start"); await first.promise; order.push("a-end"); return "a"; }, refuse);
    const b = runtime.admit(1, async () => { order.push("b"); return "b"; }, refuse);
    await Promise.resolve();
    expect(runtime.state).toMatchObject({ pending: 2, pendingBytes: 2 });
    first.resolve();
    expect(await Promise.all([a, b])).toEqual(["a", "b"]);
    await runtime.drain();
    expect(order).toEqual(["a-start", "a-end", "b"]);
    expect(runtime.state).toMatchObject({ pending: 0, pendingBytes: 0 });
  });

  it("refuses beyond the request and byte budgets without queuing, and keeps going after a failure", async () => {
    const runtime = new RoomRuntime<number>({ maxPending: 1, maxPendingBytes: 10 }, 1);
    const hold = deferred<void>();
    const running = runtime.admit(4, async () => { await hold.promise; throw new Error("storage"); }, refuse);
    expect(await runtime.admit(1, async () => "late", refuse)).toBe("busy");
    hold.resolve(); await expect(running).rejects.toThrow("storage");
    expect(await runtime.admit(11, async () => "big", refuse)).toBe("busy");
    expect(await runtime.admit(10, async () => "fits", refuse)).toBe("fits");
  });

  it("retires once: queued work is refused as fenced, failure observers run, later calls are refused", async () => {
    const runtime = new RoomRuntime<number>({}, 1), failed = vi.fn(), hold = deferred<void>();
    runtime.subscribeFailure(failed);
    runtime.subscribeFailure(() => { throw new Error("broken host"); });
    const running = runtime.admit(1, async () => { await hold.promise; runtime.retire(); return "saved"; }, refuse);
    const queued = runtime.admit(1, async () => "never", refuse);
    hold.resolve();
    expect(await running).toBe("saved"); expect(await queued).toBe("fenced-queued");
    expect(failed).toHaveBeenCalledOnce();
    expect(await runtime.admit(1, async () => "never", refuse)).toBe("fenced");
    runtime.retire(); expect(failed).toHaveBeenCalledOnce();
    const late = vi.fn(); runtime.subscribeFailure(late); expect(late).toHaveBeenCalledOnce();
    expect(() => runtime.subscribe(() => undefined)).toThrow("Room stopped");
  });

  it("gives each observer its own copy and drops one that throws", () => {
    const runtime = new RoomRuntime<{ n: number }>({}, 1), seen: Array<{ n: number }> = [];
    runtime.subscribe(event => { event.n += 1; seen.push(event); });
    runtime.subscribe(() => { throw new Error("observer"); });
    runtime.subscribe(event => seen.push(event));
    runtime.publish(() => ({ n: 1 })); runtime.publish(() => ({ n: 5 }));
    expect(seen).toEqual([{ n: 2 }, { n: 1 }, { n: 6 }, { n: 5 }]);
  });

  it("checks the owner term up front and retires when the monitor loses the owner", async () => {
    vi.useFakeTimers();
    expect(() => new RoomRuntime({ ownership: { term: 2, readTerm: async () => 2 } }, 1)).toThrow(/owner/u);
    let term = 1;
    const runtime = new RoomRuntime<number>({ ownership: { term: 1, intervalMs: 10, timeoutMs: 5, readTerm: async () => term } }, 1);
    const failed = vi.fn(); runtime.subscribeFailure(failed);
    await runtime.start(); term = 2;
    await vi.advanceTimersByTimeAsync(10);
    expect(failed).toHaveBeenCalledOnce(); expect(runtime.state).toMatchObject({ stopped: true, retired: true });
    expect(vi.getTimerCount()).toBe(0);
  });
});
