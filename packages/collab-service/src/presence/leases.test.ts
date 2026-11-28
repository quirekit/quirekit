import { describe, expect, it, vi } from "vitest";
import { PresenceLeases } from "./leases";

interface Peer { readonly id: string; readonly at: number | null }

describe("presence leases", () => {
  it("lists other owners' active peers and notifies only on visible changes", () => {
    const leases = new PresenceLeases<Peer>(), changed = vi.fn();
    leases.subscribe(changed);
    leases.connect("s1"); leases.connect("s2");
    leases.put("c1:a", { owner: "s1", clientId: "c1", sequence: 1, active: true, peer: { id: "c1:a", at: 3 } });
    leases.put("c1:a", { owner: "s1", clientId: "c1", sequence: 2, active: true, peer: { id: "c1:a", at: 3 } });
    expect(changed).toHaveBeenCalledOnce();
    expect(leases.list("s2")).toEqual([{ id: "c1:a", at: 3 }]); expect(leases.list("s1")).toEqual([]);
    expect(leases.roster()).toEqual([{ owner: "s1", peer: { id: "c1:a", at: 3 } }]);
    leases.remap(entry => entry.peer.at === null ? null : { ...entry.peer, at: entry.peer.at + 1 });
    expect(leases.list("s2")).toEqual([{ id: "c1:a", at: 4 }]); expect(changed).toHaveBeenCalledTimes(2);
    leases.disconnect("s1");
    expect(leases.list("s2")).toEqual([]); expect(changed).toHaveBeenCalledTimes(3); expect(leases.connected("s1")).toBe(false);
  });

  it("enforces entry and participant limits", () => {
    const leases = new PresenceLeases<Peer>({ maxEntries: 2, maxPeers: 1 });
    leases.connect("s");
    leases.reserve(undefined, true);
    leases.put("a", { owner: "s", clientId: "a", sequence: 1, active: true, peer: { id: "a", at: null } });
    expect(() => leases.reserve(undefined, true)).toThrow(/participant/u);
    leases.reserve(undefined, false);
    leases.put("b", { owner: "s", clientId: "b", sequence: 1, active: false, peer: { id: "b", at: null } });
    expect(() => leases.reserve(undefined, false)).toThrow(/entry limit/u);
    expect(() => leases.reserve(leases.get("a"), true)).not.toThrow();
  });

  it("expires ephemeral owners and stale entries by lease time", () => {
    let now = 0;
    const leases = new PresenceLeases<Peer>({ leaseMs: 100, now: () => now });
    leases.connect("http", true); leases.connect("socket");
    leases.put("a", { owner: "socket", clientId: "a", sequence: 1, active: true, peer: { id: "a", at: 1 } });
    now = 100; leases.sweep();
    expect(leases.connected("http")).toBe(false); expect(leases.connected("socket")).toBe(true);
    expect(leases.get("a")).toBeUndefined();
    leases.destroy(); expect(() => leases.connect("x")).toThrow(/stopped/u);
  });
});
