// @vitest-environment happy-dom
import type { QuireKitTourFinish, QuireKitTourStep } from "@quirekit/ui/shared";
import { useState } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { QuireTour } from "../src";

const cleanups: Array<() => void> = [];
afterEach(() => cleanups.splice(0).forEach(dispose => dispose()));
/** @param selector - Query. @returns Finder used by a step. */
const at = (selector: string) => () => document.querySelector<HTMLElement>(selector);
/** @returns Visible step, or null while the page is uncovered. */
const card = () => document.querySelector<HTMLElement>(".qk-tour__content[data-state=open]");
const title = () => card()?.querySelector(".qk-tour__title")?.textContent;
/** @param label - Button text in the visible step. */
const press = (label: string) => [...card()!.querySelectorAll("button")].find(button => button.textContent === label)!.click();

/** @param steps - Steps under test. @param page - Elements they point at. @returns Opens a step and reports end reasons. */
async function mount(steps: QuireKitTourStep[], page: string) {
  const ends: QuireKitTourFinish[] = [], host = document.createElement("div"), root = document.createElement("div");
  host.innerHTML = page; document.body.append(host, root);
  let open!: (step: string | null) => void;
  /** @returns Tour owned by a stateful host. */
  function Host() {
    const [step, change] = useState<string | null>(null);
    open = change;
    return <QuireTour steps={steps} step={step} onStepChange={change} onFinish={reason => { ends.push(reason); }} />;
  }
  const app = createRoot(root); app.render(<Host />);
  cleanups.push(() => { app.unmount(); root.remove(); host.remove(); });
  await vi.waitFor(() => expect(open).toBeTypeOf("function"));
  return { open, ends, host };
}

it("follows the uncovered control, waits for late targets and steps back when they close", async () => {
  const tour = await mount([
    { id: "open", title: "Open", target: at("#open"), action: at("#open") },
    { id: "confirm", title: "Confirm", target: at("#dialog"), action: at("#dialog button"), delay: 30 }
  ], "<button id=open></button>");
  tour.host.querySelector("#open")!.addEventListener("click", event => {
    event.stopPropagation();
    setTimeout(() => tour.host.insertAdjacentHTML("beforeend", "<div id=dialog><button></button></div>"), 60);
  });
  tour.open("open");
  await vi.waitFor(() => expect(title()).toBe("Open"));
  press("下一步");
  await vi.waitFor(() => expect(title()).toBe("Confirm"));
  tour.host.querySelector("#dialog")!.remove();
  await vi.waitFor(() => expect(title()).toBe("Open"));
  tour.host.querySelector<HTMLElement>("#open")!.click();
  await vi.waitFor(() => expect(title()).toBe("Confirm"));
  press("完成");
  await vi.waitFor(() => expect(tour.ends).toEqual(["completed"]));
  await vi.waitFor(() => expect(card()).toBeNull());
});

it("offers a way back only to explanations, and ends on skip or Escape", async () => {
  const tour = await mount([
    { id: "a", title: "First", target: at("#a") }, { id: "b", title: "Second", target: at("#b") }, { id: "c", title: "Third", target: at("#a") }
  ], "<p id=a></p><p id=b></p>");
  tour.open("a");
  await vi.waitFor(() => expect(title()).toBe("First"));
  press("下一步");
  await vi.waitFor(() => expect(title()).toBe("Second"));
  press("上一步");
  await vi.waitFor(() => expect(title()).toBe("First"));
  press("跳过");
  await vi.waitFor(() => expect(tour.ends).toEqual(["skipped"]));
  tour.open("b");
  await vi.waitFor(() => expect(title()).toBe("Second"));
  document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  await vi.waitFor(() => expect(tour.ends).toEqual(["skipped", "skipped"]));
});

it("keeps the explanation in view over a target that fills the window", async () => {
  const tour = await mount([{ id: "a", title: "First", target: at("#page") }], "<div id=page></div>");
  let bottom = innerHeight;
  tour.host.querySelector("#page")!.getBoundingClientRect = () => ({ left: 0, right: innerWidth, top: 0, bottom, x: 0, y: 0, width: innerWidth, height: bottom }) as DOMRect;
  tour.open("a");
  const inside = () => document.querySelector<HTMLElement>(".qk-tour__positioner")?.dataset.inside;
  await vi.waitFor(() => expect([title(), inside()]).toEqual(["First", "true"]));
  bottom = 40;
  window.dispatchEvent(new Event("resize"));
  await vi.waitFor(() => expect(inside()).toBeUndefined());
});
