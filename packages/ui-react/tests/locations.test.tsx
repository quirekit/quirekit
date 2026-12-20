// @vitest-environment happy-dom
import { StrictMode, act, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { QuireLocaleProvider } from "../src/providers/context";
import { QuireAnchor, QuireCarousel } from "../src/interaction";

let host: HTMLDivElement;
let root: ReturnType<typeof createRoot>;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/** @param tree - User content. @returns Completion of rendering. */
async function render(tree: ReactNode) {
  await act(() => root.render(<StrictMode><QuireLocaleProvider locale="en">{tree}</QuireLocaleProvider></StrictMode>));
}

const items = [
  { key: "a", label: "Atlas", note: "District maps" },
  { key: "b", label: "Guide", note: "Walking directions" },
  { key: "c", label: "Notes", note: "Field reports" }
];

test("anchor SSR preserves native nesting, Unicode fragments and empty landmark omission", () => {
  expect(renderToString(<QuireAnchor items={[]} />)).toBe("");
  const html = renderToString(<QuireAnchor title="Index" items={[
    { label: "Introduction", id: "intro", children: [{ label: "Tips", id: "说明 100%" }] }
  ]} />);
  expect(html).toContain('aria-label="Index"');
  expect(html).toContain('href="#' + encodeURIComponent("说明 100%") + '"');
  expect(html.match(/<ol /g)).toHaveLength(2);
});

test("anchor navigation is cancellable, relative to its owner and removes only temporary focus", async () => {
  const owner = document.createElement("section");
  const heading = document.createElement("h2");
  heading.id = "destination";
  owner.append(heading);
  document.body.append(owner);
  vi.spyOn(owner, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 90, 400, 200));
  vi.spyOn(heading, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 280, 400, 24));
  vi.spyOn(heading, "getClientRects").mockImplementation(() =>
    [heading.getBoundingClientRect()] as unknown as DOMRectList);
  const scroll = vi.spyOn(owner, "scrollTo");
  let cancel = true;
  const navigate = vi.fn((_: unknown, event: MouseEvent) => { if (cancel) event.preventDefault(); });
  try {
    await render(<QuireAnchor title="Index" scrollContainer={() => owner} history={false} offset={20}
      items={[{ id: heading.id, label: "Destination" }]} onNavigate={navigate} />);
    const link = host.querySelector("a")!;
    await act(() => link.click());
    expect(scroll).not.toHaveBeenCalled();
    cancel = false;
    await act(() => link.click());
    expect(navigate).toHaveBeenCalledTimes(2);
    expect(scroll).toHaveBeenCalledExactlyOnceWith({ top: 170, behavior: "smooth" });
    expect(document.activeElement).toBe(heading);
    expect(heading.getAttribute("tabindex")).toBe("-1");
    await render(null);
    expect(heading.hasAttribute("tabindex")).toBe(false);
  } finally { owner.remove(); }
});

test("scrolling carousel SSR names slides, preserves content and groups indicators by page", () => {
  const html = renderToString(<QuireLocaleProvider locale="en"><QuireCarousel items={items} label="Albums"
    slidesPerPage={2} loop={false} renderItem={({ item }) => <button>{item.note}</button>} />
  </QuireLocaleProvider>);
  expect(html).toContain('role="region"');
  expect(html).toContain('aria-roledescription="carousel"');
  expect(html).toContain('aria-label="Atlas, 1 of 3"');
  expect(html).toContain("Walking directions");
  expect(html).toContain("--slides-per-page:2");
  expect(html.match(/class="qk-carousel__indicator"/g)).toHaveLength(2);
  expect(html.match(/ inert=/g)).toHaveLength(1);
  expect(html).toContain('aria-label="Previous page"');
  expect(html).toContain('aria-label="Next page"');
});

test.each(["slide", "card"] as const)("the %s effect projects the controlled page before hydration and renders no empty controls", effect => {
  const markup = renderToString(<QuireCarousel effect={effect} label="Albums" items={items} page={2} defaultPage={0} />);
  expect(markup.match(/ inert=/g)).toHaveLength(2);
  expect(markup).toContain('aria-current="true"');
  expect(markup).toContain("3 / 3");
  const empty = renderToString(<QuireCarousel effect={effect} label="Albums" items={[]} empty="Empty" />);
  expect(empty).toContain("Empty");
  expect(empty).not.toContain("<button");
  expect(empty).not.toContain("1 / 0");
});

test("the card stage wraps neighbors, preserves host control and waits for accepted changes", async () => {
  const change = vi.fn();
  const example = <QuireCarousel label="Albums" items={items} effect="card" page={0} onPageChange={change}
    renderItem={({ item }) => <button>{item.note}</button>} />;
  await render(example);
  const cards = host.querySelectorAll<HTMLElement>(".qk-carousel__card");
  expect(cards[1]!.style.transform).toContain("translateX(38%)");
  expect(cards[2]!.style.transform).toContain("translateX(-38%)");
  await act(() => host.querySelector<HTMLButtonElement>('[aria-label="Previous page"]')!.click());
  expect(change).toHaveBeenCalledExactlyOnceWith(2);
  expect(cards[0]!.getAttribute("aria-hidden")).toBe("false");
  await render(<QuireCarousel label="Albums" items={items} effect="card" page={2} onPageChange={change} loop={false} />);
  expect(cards[2]!.getAttribute("aria-hidden")).toBe("false");
  expect(host.querySelector<HTMLButtonElement>('[aria-label="Next page"]')!.disabled).toBe(true);
});

test("autoplay pauses on focus and releases timers when the card stage unmounts", async () => {
  vi.useFakeTimers();
  const change = vi.fn();
  await render(<QuireCarousel items={items} label="Albums" effect="card" autoplay={100} onPageChange={change} />);
  const button = host.querySelector<HTMLButtonElement>('[aria-label="Next page"]')!;
  await act(() => button.focus());
  await act(async () => { await vi.advanceTimersByTimeAsync(250); });
  expect(change).not.toHaveBeenCalled();
  await act(() => button.blur());
  await act(async () => { await vi.advanceTimersByTimeAsync(101); });
  expect(change).toHaveBeenCalledExactlyOnceWith(1);
  await render(null);
  await act(async () => { await vi.advanceTimersByTimeAsync(250); });
  expect(change).toHaveBeenCalledTimes(1);
});
