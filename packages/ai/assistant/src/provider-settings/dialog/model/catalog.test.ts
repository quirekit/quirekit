import { expect, it, vi } from "vitest";
import { providerModelCatalog, toggleProviderModel } from "./catalog";
import { providerLogo, watchProviderHost } from "./presentation";

it("keeps selected models first and matches display labels without losing saved metadata", () => {
  const models = Array.from({length: 10}, (_, index) => ({id: String(index), label: "Name " + index}));
  const kept = [{id:"9", label:"Custom"}];
  const connected = {status:"connected" as const, models};
  expect(providerModelCatalog(kept, connected, "").shown).toEqual([...kept, ...models.slice(0,9)]);
  expect(providerModelCatalog(kept, connected, " name 2 ").shown).toEqual([models[2]]);
  expect(providerModelCatalog(kept, undefined, "stale filter")).toEqual({searchable:false, shown:kept});
  expect(toggleProviderModel(kept, {id:"9"}, true)).toBeUndefined();
  expect(toggleProviderModel(kept, {id:"9"}, false)).toEqual([]);
  expect(providerLogo(" <svg/>", "Demo").source).toMatch(/^data:image\/svg\+xml;.*%3Csvg%2F%3E/);
});

it("discards a check that completes after changing hosts or closing settings", async () => {
  const notify = vi.fn();
  let finish!: () => void;
  const pending = new Promise<void>(resolve => { finish = resolve; });
  const release = watchProviderHost("https://example.test", notify, () => pending);
  await Promise.resolve();
  release();
  finish();
  await pending;
  await new Promise(resolve => setTimeout(resolve, 0));
  expect(notify.mock.calls).toEqual([["checking"]]);
});
