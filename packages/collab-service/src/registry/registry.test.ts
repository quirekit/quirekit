import { expect, it, vi } from "vitest";
import { RoomRegistry } from "./registry";

/** @param documentId - Namespace the stand-in room reports. @returns Room and presence stand-ins. */
function hosted(documentId: string) {
  const state = { stopped: false, pending: 0 };
  return {
    room: { clock: { documentId }, state, drain: vi.fn(async () => undefined), destroy: vi.fn(() => { state.stopped = true; }) },
    presence: { sweep: vi.fn(), destroy: vi.fn() }
  };
}

it("shares one open per document, evicts idle unpinned rooms and drains on destroy", async () => {
  let now = 0;
  const opened: Array<ReturnType<typeof hosted>> = [];
  const registry = new RoomRegistry({ idleMs: 10, maxRooms: 2, now: () => now,
    openRoom: async (id: string) => { const value = hosted(id === "wrong" ? "other" : id); opened.push(value); return value; } });
  const [a, b] = await Promise.all([registry.acquire("doc"), registry.acquire("doc")]);
  expect(opened).toHaveLength(1); expect(a.room).toBe(b.room);
  await expect(registry.acquire("wrong")).rejects.toThrow(/namespace/u);
  expect(opened[1]!.presence.destroy).toHaveBeenCalledOnce(); expect(registry.size).toBe(1);
  a.release(); a.release(); now = 20; registry.sweep();
  expect(registry.size).toBe(1); expect(opened[0]!.presence.sweep).toHaveBeenCalled();
  b.release(); now = 40; registry.sweep();
  expect(registry.size).toBe(0); expect(opened[0]!.room.destroy).toHaveBeenCalledOnce();
  const c = await registry.acquire("doc"); expect(c.room).not.toBe(a.room);
  await registry.destroy();
  expect(opened[2]!.room.drain).toHaveBeenCalledOnce();
  await expect(registry.acquire("doc")).rejects.toThrow(/stopped/u);
});
