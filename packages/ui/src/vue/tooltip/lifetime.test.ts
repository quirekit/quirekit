// @vitest-environment happy-dom
import { createApp, defineComponent, h, nextTick, onMounted, ref } from "vue";
import { afterEach, expect, it, vi } from "vitest";
import TooltipRoot from "./root.vue";
import TooltipTrigger from "./trigger.vue";

afterEach(() => { document.body.replaceChildren(); vi.restoreAllMocks(); });

it("ends the page-wide subscription of a tooltip removed in the update that mounted it", async () => {
  // The store is module-private; its subscriber set is the only place that receives these callbacks.
  const live = new Set<unknown>(), seen: unknown[] = [];
  const add = Set.prototype.add, remove = Set.prototype.delete;
  /** @param value - Set member. @returns Whether it is the tooltip store's subscriber. */
  const subscriber = (value: unknown): boolean => typeof value === "function" && Function.prototype.toString.call(value).includes("id.change");
  vi.spyOn(Set.prototype, "add").mockImplementation(function (this: Set<unknown>, value) {
    if (this !== live && subscriber(value)) { add.call(live, value); seen.push(value); }
    return add.call(this, value);
  });
  vi.spyOn(Set.prototype, "delete").mockImplementation(function (this: Set<unknown>, value) {
    if (this !== live && subscriber(value)) remove.call(live, value);
    return remove.call(this, value);
  });
  const kept = ref(true);
  const app = createApp(defineComponent({
    setup() {
      const folded = ref(false);
      onMounted(() => { folded.value = true; });
      /** @param label - Button text. @returns One tooltip. */
      const tip = (label: string) => h(TooltipRoot, { key: label }, { default: () => h(TooltipTrigger, { asChild: true }, () => h("button", label)) });
      return () => [kept.value ? tip("Kept") : null, folded.value ? null : tip("Folded")];
    }
  }));
  app.mount(document.body.appendChild(document.createElement("div")));
  await nextTick(); await Promise.resolve();
  // The folded tooltip never subscribes: its cleanup runs before the queued subscription.
  expect(seen).toHaveLength(1);
  expect(live.size).toBe(1);
  kept.value = false;
  await nextTick(); await Promise.resolve();
  expect(live.size).toBe(0);
  app.unmount();
});
