// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from "vitest";
import { createApp, h, nextTick } from "vue";
import QuireCascader from "./cascader.vue";

const nodes = [
  { id: "east", label: "East", children: [
    { id: "north", label: "North", children: [{ id: "city", label: "City" }] }, { id: "south", label: "South" }
  ] },
  { id: "west", label: "West", children: [{ id: "coast", label: "Coast" }] }
];
const cleanups: Array<() => void> = [];
afterEach(() => { cleanups.splice(0).forEach(cleanup => cleanup()); vi.restoreAllMocks(); });

/** Opens one cascader. @param props - Public values beside the fixture hierarchy. @returns Disposable host. */
async function open(props: Record<string, unknown> = {}): Promise<HTMLElement> {
  const host = document.createElement("div");
  document.body.append(host);
  const app = createApp({ render: () => h(QuireCascader, { label: "Region", nodes, portalled: false, ...props }) });
  app.mount(host);
  cleanups.push(() => { app.unmount(); host.remove(); });
  host.querySelector<HTMLElement>(".qk-hierarchy-picker__trigger")!.click();
  await settle();
  return host;
}
/** Lets focus and rendering finish. */
async function settle(): Promise<void> { for (let turn = 0; turn < 4; turn += 1) await nextTick(); }
/** @param host - Mounted field. @returns Visible level depths. */
const levels = (host: HTMLElement) => [...host.querySelectorAll<HTMLElement>("[data-cascader-level]")].map(level => level.dataset.cascaderLevel);
/** @param host - Mounted field. @param id - Option to activate. */
async function pick(host: HTMLElement, id: string): Promise<void> {
  host.querySelector<HTMLElement>(`[role="option"][data-value="${id}"]`)!.click();
  await settle();
}

it("opens the committed path as columns of one panel", async () => {
  const host = await open({ defaultValue: ["east", "north", "city"] });
  expect(levels(host)).toEqual(["0", "1", "2"]);
  expect(host.querySelectorAll(".qk-cascader__columns")).toHaveLength(1);
  expect(host.querySelector('[data-value="east"]')!.hasAttribute("data-selected")).toBe(true);
  expect(host.querySelector('[data-value="city"] .qk-cascader__check')).not.toBeNull();
  await pick(host, "west");
  expect(levels(host)).toEqual(["0", "1"]);
});

it("starts from the first level without a value and commits only a leaf", async () => {
  const change = vi.fn();
  const host = await open({ onValueChange: change });
  expect(levels(host)).toEqual(["0"]);
  await pick(host, "east");
  expect(change).not.toHaveBeenCalled();
  await pick(host, "south");
  expect(change).toHaveBeenCalledExactlyOnceWith(["east", "south"]);
});

it("shows one level at a time with a return action on phones", async () => {
  vi.spyOn(window, "matchMedia").mockImplementation(media => ({
    matches: false, media, onchange: null, addEventListener: vi.fn(), removeEventListener: vi.fn(),
    addListener: vi.fn(), removeListener: vi.fn(), dispatchEvent: () => true
  }));
  const host = await open({ defaultValue: ["east", "north", "city"] });
  expect(levels(host)).toEqual(["2"]);
  host.querySelector<HTMLElement>('[aria-label="返回上一级：North"]')!.click();
  await settle();
  expect(levels(host)).toEqual(["1"]);
  expect(document.activeElement).toBe(host.querySelector('[data-cascader-level="1"] [role="listbox"]'));
  expect(host.querySelector('[data-value="north"]')!.hasAttribute("data-selected")).toBe(true);
  await pick(host, "north");
  expect(document.activeElement).toBe(host.querySelector('[data-cascader-level="2"] [role="listbox"]'));
});
