import { describe, expect, it } from "vitest";
import { bindSealLibraryItem, unbindSealLibraryItem } from "./binding";
import { activeSealBinding, sealAppearanceFingerprint } from "./item";
import { createBrowserSealLibraryStore } from "./store";
import type { SealLibraryItem } from "./types";

const item: SealLibraryItem = { id: "a", kind: "signature", name: "王一帅", png: Uint8Array.of(1, 2, 3), size: { width: 36, height: 12 },
  source: { kind: "typed", text: "王一帅", font: "cursive", color: "#000" }, created: "2026-11-16T00:00:00Z" };

describe("seal library", () => {
  it("keeps a binding only while the appearance it was made for is unchanged", () => {
    const bound = { ...item, binding: { source: "platform", id: "s1", appearance: sealAppearanceFingerprint(item) } };
    expect(activeSealBinding(bound)?.id).toBe("s1");
    expect(activeSealBinding({ ...bound, png: Uint8Array.of(1, 2, 4) })).toBeUndefined();
    expect(activeSealBinding({ ...bound, size: { width: 40, height: 12 } })).toBeUndefined();
    expect(activeSealBinding(item)).toBeUndefined();
  });

  it("stores items in web storage newest first, and survives storage that fails", async () => {
    const map = new Map<string, string>(), storage = { getItem: (key: string) => map.get(key) ?? null, setItem: (key: string, value: string) => { map.set(key, value); } } as Storage;
    const store = createBrowserSealLibraryStore(storage, "k");
    await store.save(item); await store.save({ ...item, id: "b", name: "印章" });
    expect((await store.list()).map(entry => entry.id)).toEqual(["b", "a"]);
    const reopened = await createBrowserSealLibraryStore(storage, "k").list();
    expect([reopened[1]!.png, reopened[1]!.size]).toEqual([item.png, item.size]);
    await store.remove("b");
    expect((await createBrowserSealLibraryStore(storage, "k").list()).map(entry => entry.id)).toEqual(["a"]);
    const memory = createBrowserSealLibraryStore(undefined);
    await memory.save(item);
    expect((await memory.list()).length).toBe(1);
  });

  it("uses a SHA-256 appearance fingerprint and retains updates made by another store", async () => {
    expect(sealAppearanceFingerprint(item)).toMatch(/^[a-f0-9]{64}$/u);
    const map = new Map<string, string>();
    const storage = { getItem: (key: string) => map.get(key) ?? null, setItem: (key: string, value: string) => { map.set(key, value); } } as Storage;
    const first = createBrowserSealLibraryStore(storage, "shared"), second = createBrowserSealLibraryStore(storage, "shared");
    await first.list(); await second.list();
    await first.save(item); await second.save({ ...item, id: "b" });
    expect((await first.list()).map(entry => entry.id)).toEqual(["b", "a"]);
    await first.remove("a");
    expect((await second.list()).map(entry => entry.id)).toEqual(["b"]);
  });

  it("reports failed persistence and protects malformed stored data", async () => {
    const full = createBrowserSealLibraryStore({ getItem: () => "[]", setItem: () => { throw new Error("full"); } } as unknown as Storage);
    await expect(full.save(item)).rejects.toThrow();
    const set = { count: 0 }, broken = createBrowserSealLibraryStore({ getItem: () => "{", setItem: () => { set.count++; } } as unknown as Storage);
    await expect(broken.save(item)).rejects.toThrow();
    expect(set.count).toBe(0);
  });

  it("saves a completed binding on the same item and refuses one made for an appearance edited meanwhile", async () => {
    const store = createBrowserSealLibraryStore(undefined);
    await store.save(item);
    const bound = await bindSealLibraryItem(store, "a", "ca", async () => ({ status: "bound", binding: { id: "c1", holder: "测试", test: true } }));
    expect(bound.status).toBe("bound");
    expect(activeSealBinding((await store.list())[0]!)).toMatchObject({ source: "ca", id: "c1", holder: "测试", test: true });
    await unbindSealLibraryItem(store, "a");
    expect((await store.list())[0]!.binding).toBeUndefined();
    const pending = await bindSealLibraryItem(store, "a", "ca", async () => ({ status: "pending", message: "审核中" }));
    expect([pending.status, (await store.list())[0]!.binding]).toEqual(["pending", undefined]);
    await expect(bindSealLibraryItem(store, "a", "ca", async () => {
      await store.save({ ...item, png: Uint8Array.of(9) });
      return { status: "bound", binding: { id: "c2" } };
    })).rejects.toThrow("绑定期间图样已修改");
    expect((await store.list())[0]!.binding).toBeUndefined();
  });
});
