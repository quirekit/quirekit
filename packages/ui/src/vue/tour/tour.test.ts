// @vitest-environment happy-dom
import { createApp, h, nextTick, reactive } from "vue";
import { afterEach, expect, it, vi } from "vitest";
import { readTourPlacement, type QuireKitTourFinish, type QuireKitTourStep } from "../../components/tour";
import Tour from "./tour.vue";

const cleanups: Array<() => void> = [];
afterEach(() => cleanups.splice(0).forEach(dispose => dispose()));

/**
 * @param steps - Steps under test.
 * @param page - Elements the steps point at.
 * @returns Live state, end reasons and readers of the visible step.
 */
function mount(steps: QuireKitTourStep[], page: string) {
  const state = reactive({ step: null as string | null }), ends: QuireKitTourFinish[] = [];
  const host = document.createElement("div"), root = document.createElement("div");
  host.innerHTML = page; document.body.append(host, root);
  const app = createApp({ render: () => h(Tour, { steps, step: state.step, "onUpdate:step": (step: string | null) => { state.step = step; }, onFinish: (reason: QuireKitTourFinish) => { ends.push(reason); } }) });
  app.mount(root); cleanups.push(() => { app.unmount(); root.remove(); host.remove(); });
  const card = () => document.querySelector<HTMLElement>(".qk-tour__content[data-state=open]");
  return { state, ends, host, title: () => card()?.querySelector(".qk-tour__title")?.textContent,
    press: (label: string) => [...card()!.querySelectorAll("button")].find(button => button.textContent === label)!.click() };
}
/** @param selector - Query. @returns Finder used by a step. */
const at = (selector: string) => () => document.querySelector<HTMLElement>(selector);

it("moves on when the reader uses the uncovered control, and uses it for them on next", async () => {
  const tour = mount([
    { id: "a", title: "First", target: at("#a"), action: at("#a") },
    { id: "b", title: "Second", target: at("#b"), action: at("#b") }
  ], "<button id=a></button><button id=b></button>");
  const used = vi.fn();
  // A host that stops its own events must not hold the tour back.
  for (const button of tour.host.querySelectorAll("button")) button.addEventListener("click", event => { event.stopPropagation(); used(button.id); });
  tour.state.step = "a";
  await vi.waitFor(() => expect(tour.title()).toBe("First"));
  tour.host.querySelector<HTMLElement>("#a")!.click();
  await vi.waitFor(() => expect(tour.title()).toBe("Second"));
  tour.press("完成");
  await vi.waitFor(() => expect(tour.ends).toEqual(["completed"]));
  expect(used.mock.calls.flat()).toEqual(["a", "b"]);
  expect(tour.state.step).toBeNull();
  await vi.waitFor(() => expect(tour.title()).toBeUndefined());
});

it("waits for a target, leaves time to see the last result, and returns when it is closed", async () => {
  const tour = mount([
    { id: "open", title: "Open", target: at("#open"), action: at("#open") },
    { id: "confirm", title: "Confirm", target: at("#dialog"), action: at("#dialog button"), delay: 60 }
  ], "<button id=open></button>");
  tour.state.step = "confirm";
  await new Promise(done => setTimeout(done, 20));
  expect(tour.title()).toBeUndefined();
  await new Promise(done => setTimeout(done, 80));
  expect(tour.title()).toBeUndefined();
  tour.host.insertAdjacentHTML("beforeend", "<div id=dialog><button></button></div>");
  await vi.waitFor(() => expect(tour.title()).toBe("Confirm"));
  tour.host.querySelector("#dialog")!.remove();
  await vi.waitFor(() => expect(tour.title()).toBe("Open"));
  expect(tour.ends).toEqual([]);
});

it("offers a way back only to explanations, and ends on skip or Escape", async () => {
  const tour = mount([
    { id: "a", title: "First", target: at("#a") }, { id: "b", title: "Second", target: at("#b") }, { id: "c", title: "Third", target: at("#a") }
  ], "<p id=a></p><p id=b></p>");
  tour.state.step = "a";
  await vi.waitFor(() => expect(tour.title()).toBe("First"));
  tour.press("下一步");
  await vi.waitFor(() => expect(tour.title()).toBe("Second"));
  tour.press("上一步");
  await vi.waitFor(() => expect(tour.title()).toBe("First"));
  tour.press("跳过");
  await vi.waitFor(() => expect(tour.ends).toEqual(["skipped"]));
  tour.state.step = "b"; await nextTick();
  await vi.waitFor(() => expect(tour.title()).toBe("Second"));
  document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  await vi.waitFor(() => expect(tour.ends).toEqual(["skipped", "skipped"]));
});

it("puts the explanation on a side of the target that has room", () => {
  const box = document.createElement("div");
  /** @param placement - Preferred side. @param left - Left edge. @param right - Right edge. @param bottom - Lower edge. @returns Side used for a target with these edges. */
  const side = (placement: QuireKitTourStep["placement"], left: number, right: number, bottom = 40) => {
    box.getBoundingClientRect = () => ({ left, right, top: 0, bottom }) as DOMRect;
    return readTourPlacement({ id: "a", title: "First", target: () => box, placement });
  };
  expect(side("right-start", 20, innerWidth - 400)).toBe("right-start");
  expect(side("right-start", 400, innerWidth - 20)).toBe("right-start");
  expect(side("right-start", 20, innerWidth - 20)).toBe("bottom");
  expect(side("bottom-end", 400, innerWidth, innerHeight)).toBe("right");
  expect(side("bottom-end", 20, innerWidth, innerHeight)).toBe("bottom-end");
});

it("keeps the explanation in view over a target that fills the window", async () => {
  const tour = mount([{ id: "a", title: "First", target: at("#page") }], "<div id=page></div>");
  let bottom = innerHeight;
  tour.host.querySelector("#page")!.getBoundingClientRect = () => ({ left: 0, right: innerWidth, top: 0, bottom, x: 0, y: 0, width: innerWidth, height: bottom }) as DOMRect;
  tour.state.step = "a";
  const inside = () => document.querySelector<HTMLElement>(".qk-tour__positioner")?.dataset.inside;
  await vi.waitFor(() => expect([tour.title(), inside()]).toEqual(["First", "true"]));
  bottom = 40;
  window.dispatchEvent(new Event("resize"));
  await vi.waitFor(() => expect(inside()).toBeUndefined());
});
