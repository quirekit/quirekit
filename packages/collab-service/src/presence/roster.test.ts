import { afterEach, expect, it, vi } from "vitest";
import { RosterChannel } from "./roster";
import type { RosterDelta } from "./types";

afterEach(() => vi.useRealTimers());

it("sends one coalesced delta per window, excluding the owner and unchanged peers", async () => {
  vi.useFakeTimers();
  let peers = [{ id: "me", name: "Me" }, { id: "a", name: "A" }];
  const listeners = new Set<() => void>(), sent: Array<RosterDelta<{ id: string; name: string }>> = [];
  const source = {
    subscribe: (listener: () => void) => { listeners.add(listener); return () => listeners.delete(listener); },
    list: (owner: string) => peers.filter(peer => peer.id !== owner)
  };
  const channel = new RosterChannel(source, "me", async delta => { sent.push(delta); });
  expect(channel.initial()).toEqual([{ id: "a", name: "A" }]);
  peers = [...peers, { id: "b", name: "B" }]; listeners.forEach(listener => listener());
  peers = peers.filter(peer => peer.id !== "a"); listeners.forEach(listener => listener());
  await vi.advanceTimersByTimeAsync(25);
  expect(sent).toEqual([{ upserts: [{ id: "b", name: "B" }], removed: ["a"] }]);
  listeners.forEach(listener => listener()); await vi.advanceTimersByTimeAsync(25);
  expect(sent).toHaveLength(1);
  channel.destroy(); expect(listeners.size).toBe(0); expect(vi.getTimerCount()).toBe(0);
});
