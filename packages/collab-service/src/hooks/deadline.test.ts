import { afterEach, expect, it, vi } from "vitest";
import { awaitHook } from "./deadline";

afterEach(() => vi.useRealTimers());

it("settles with the hook, its deadline or the lifetime, and leaves no timers", async () => {
  vi.useFakeTimers();
  const lifetime = new AbortController();
  await expect(awaitHook(Promise.resolve(7), lifetime.signal, 100)).resolves.toBe(7);
  const late = awaitHook(new Promise(() => undefined), lifetime.signal, 100);
  const timedOut = expect(late).rejects.toThrow("Host hook timeout");
  await vi.advanceTimersByTimeAsync(100); await timedOut;
  const pending = awaitHook(new Promise(() => undefined), lifetime.signal, 100, "Socket closed");
  lifetime.abort(); await expect(pending).rejects.toThrow("Socket closed");
  await expect(awaitHook(1, lifetime.signal, 100)).rejects.toThrow("Hook cancelled");
  expect(vi.getTimerCount()).toBe(0);
});
