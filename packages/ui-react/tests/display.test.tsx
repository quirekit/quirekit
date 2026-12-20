// @vitest-environment happy-dom
import { act, createRef, StrictMode, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { QuireLocaleProvider } from "../src/providers/context";
import {
  QuireAlert, QuireAvatar, QuireAvatarGroup, QuireBadge, QuireBreadcrumb, QuireControlGroup, QuireDescriptions,
  QuireEmptyState, QuireFileIcon, QuireProgress, QuireQRCode, QuireResult, QuireShimmer, QuireSkeleton,
  QuireStatistic, QuireTag, QuireTimeline, type QuireQRCodeHandle
} from "../src/display";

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
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/** @param tree - Subject. @returns A committed English-language tree. */
async function render(tree: ReactNode) {
  await act(() => root.render(<StrictMode><QuireLocaleProvider locale="en">{tree}</QuireLocaleProvider></StrictMode>));
}

test("dismissal leaves a controlled alert open until accepted and removes an uncontrolled notice", async () => {
  const close = vi.fn();
  const change = vi.fn();
  await render(<QuireAlert title="Careful" color="warning" open closable role="alert"
    onClose={close} onOpenChange={change} actions={<a href="/help">Help</a>} />);
  const notice = host.querySelector("[role=alert]")!;
  expect(document.getElementById(notice.getAttribute("aria-labelledby")!)?.textContent).toBe("Careful");
  expect(notice.querySelector('[data-icon-name="triangleAlert"]')).toBeTruthy();
  await act(() => host.querySelector("button")!.click());
  expect(change).toHaveBeenCalledExactlyOnceWith(false);
  expect(close).toHaveBeenCalledOnce();
  expect(notice.isConnected).toBe(true);
  await render(<QuireAlert key="uncontrolled" icon={false} closable>Saved</QuireAlert>);
  expect(host.querySelector(".qk-alert__icon")).toBeNull();
  await act(() => host.querySelector("button")!.click());
  expect(host.childElementCount).toBe(0);
});

test("avatars preserve CJK and Latin initials, lazy image layout and localized availability", async () => {
  await render(<QuireAvatarGroup max={2} items={[
    { id: "1", name: "张小白", status: "away" }, { id: "2", name: "HQ-03" }, { id: "3", name: "Hidden" }
  ]} />);
  expect(host.querySelector('[aria-label="张小白, Away"]')?.textContent).toBe("小白");
  expect(host.querySelector("[data-single-glyph]")?.textContent).toBe("H");
  expect(host.querySelector('[aria-label="1 more member"]')?.textContent).toBe("+1");
  await render(<QuireAvatar name="Grace Hopper" src="/user.png" status="online"
    renderStatus={({ label }) => <b>{label}</b>} />);
  expect(host.querySelector(".qk-avatar__fallback")?.textContent).toBe("GH");
  expect(host.querySelector("img")?.hidden).toBe(false);
  expect(host.querySelector("img")?.getAttribute("loading")).toBe("lazy");
  expect(host.querySelector("b")?.textContent).toBe("Online");
});

test("badges associate full counts with controls and hide normalized zero by default", async () => {
  await render(<QuireBadge count={127.8}>{({ descriptionId }) => <button aria-describedby={descriptionId}>Mail</button>}</QuireBadge>);
  const id = host.querySelector("button")!.getAttribute("aria-describedby")!;
  expect(document.getElementById(id)?.textContent).toBe("127");
  expect(host.querySelector(".qk-badge__indicator--attached")?.textContent).toBe("99+");
  await render(<QuireBadge count={-2} />);
  expect(host.querySelector(".qk-badge__indicator")).toBeNull();
  await render(<QuireBadge dot />);
  expect(host.querySelector(".sr-only")?.textContent).toBe("New activity");
});

test("tag removal is labelled, isolated and host-owned within a vertical control group", async () => {
  const remove = vi.fn();
  const parent = vi.fn();
  await render(<QuireControlGroup orientation="vertical" block onClick={parent}>
    <QuireTag closable label="Full name" onClose={remove}>Full…</QuireTag>
    <QuireTag closable disabled onClose={remove}>Locked</QuireTag>
  </QuireControlGroup>);
  expect(host.querySelector(".qk-control-group--block")?.getAttribute("data-orientation")).toBe("vertical");
  const [first, second] = host.querySelectorAll("button");
  expect(document.getElementById(first!.getAttribute("aria-describedby")!)?.textContent).toBe("Full name");
  await act(() => { first!.click(); second!.click(); });
  expect(remove).toHaveBeenCalledOnce();
  expect(parent).not.toHaveBeenCalled();
  expect(first!.isConnected).toBe(true);
});

test("file identity and size are independent of the surrounding document", async () => {
  await render(<QuireFileIcon name="REPORT.PDF" size={-1} label="Report" />);
  const file = host.querySelector('[data-kind="pdf"]')!;
  expect(file.getAttribute("height")).toBe("40");
  expect(file.getAttribute("aria-label")).toBe("Report");
  expect(file.textContent).toBe("PDF");
  await render(<QuireFileIcon name="电子公文" mediaType="application/ofd" />);
  expect(host.querySelector('[data-kind="ofd"]')?.textContent).toBe("OFD");
});

test("breadcrumb keeps native targets, inert disabled entries and original indices in overflow", async () => {
  const items = [
    { key: "a", label: "Root", href: "/a", target: "_blank" },
    { key: "b", label: "Closed", href: "/b", disabled: true },
    { key: "c", label: "Parent", href: "/c" },
    { key: "d", label: "Here" }
  ];
  const navigate = vi.fn();
  await render(<QuireBreadcrumb items={items} maxItems={3} renderLeading={({ index }) => index}
    onNavigate={(item, event) => { event.preventDefault(); navigate(item); }} />);
  expect(host.querySelector("a")?.rel).toBe("noopener noreferrer");
  expect(host.querySelector("[aria-current]")?.textContent).toBe("3Here");
  await act(() => host.querySelector("button")!.click());
  const surface = document.querySelector(".qk-breadcrumb__surface")!;
  expect(surface.querySelector("[aria-disabled]")?.tagName).toBe("SPAN");
  const link = surface.querySelector("a")!;
  expect(link.textContent).toBe("2Parent");
  await act(() => link.click());
  expect(navigate).toHaveBeenCalledExactlyOnceWith(items[2]);
  expect(host.querySelector("button")?.getAttribute("aria-expanded")).toBe("false");
  await render(<QuireBreadcrumb items={[]} />);
  expect(host.querySelector("nav")).toBeNull();
});

test("description and timeline preserve zero, item spans, source order, and accessible status", async () => {
  await render(<QuireDescriptions title="Properties" columns={3} items={[
    { key: "a", label: "Count", value: 0 }, { key: "b", label: "Details", value: "", span: "full" }
  ]} />);
  expect([...host.querySelectorAll("dd")].map(node => node.textContent)).toEqual(["0", "—"]);
  expect(host.querySelector<HTMLElement>('[data-key="b"]')?.style.gridColumn).toBe("1 / -1");
  const items = [{ key: "x", title: "Created" },
    { key: "y", title: "Sent", status: "success" as const, time: "Today", dateTime: "2023-04-10" }];
  await render(<QuireTimeline items={items} reverse renderTitle={({ item, index }) => index + item.title} />);
  expect(host.querySelector(".qk-timeline__title")?.textContent).toBe("1Sent");
  expect(host.querySelector(".qk-timeline__status")?.textContent).toBe("Success");
  expect(host.querySelector("time")?.dateTime).toBe("2023-04-10");
  expect(items[0]!.key).toBe("x");
  await render(<QuireTimeline items={[]} />);
  expect(host.textContent).toBe("No records");
});

test("statistic preserves bigint and locale grouping, suppressing units for loading or invalid values", async () => {
  await render(<QuireStatistic title="Count" value={9007199254740993n} suffix="ms" />);
  expect(host.querySelector(".qk-statistic__value")?.textContent).toBe("9,007,199,254,740,993");
  expect(host.querySelectorAll("wbr")).toHaveLength(5);
  await render(<QuireStatistic title="Count" value={NaN} suffix="ms" />);
  expect(host.textContent).toBe("Count—No data");
  await render(<QuireStatistic title="Count" loading value={1} suffix="ms" />);
  expect(host.querySelector('[aria-busy="true"]')?.textContent).toBe("CountLoading");
  expect(host.querySelector(".qk-skeleton--animated")).toBeNull();
});

test("reserves locale-formatted width without copying the sample or forwarding it to the host", async () => {
  await render(<QuireStatistic title="Items" value={99} reserveValue={1000n} suffix="pcs" />);
  expect(host.querySelector(".qk-statistic__value")?.getAttribute("data-reserve")).toBe("1,000");
  expect(host.textContent).toBe("Items99pcs");
  expect(host.querySelector("[reservevalue]")).toBeNull();
  await render(<QuireStatistic title="Items" value={100} suffix="pcs" />);
  expect(host.querySelector("[data-reserve]")).toBeNull();
});

test("loading placeholders preserve final content and ignore invalid animation periods", async () => {
  await render(<QuireSkeleton shape="circle" height="24px" />);
  expect(host.querySelector("span")?.style.width).toBe("24px");
  await render(<QuireSkeleton loading={false}><QuireShimmer text="Working" duration={0} active={false} /></QuireSkeleton>);
  expect(host.querySelector(".qk-skeleton")).toBeNull();
  expect(host.querySelector("span")?.dataset.active).toBe("false");
  expect(host.querySelector("span")?.style.getPropertyValue("--qk-shimmer-duration")).toBe("");
});

test("progress clips only the visual range and keeps a hidden accessible spinner name", async () => {
  await render(<QuireProgress label="Export" defaultValue={125} />);
  expect(host.querySelector('[role="progressbar"]')?.getAttribute("aria-valuenow")).toBe("100");
  await render(<QuireProgress label="Export" defaultValue={20} max={250} renderValue={({ percent }) => percent + "%"} />);
  expect(host.querySelector(".qk-progress__value")?.textContent).toBe("50%");
  await render(<QuireProgress label="Export" shape="circle" value={0} />);
  expect(host.querySelector(".qk-progress__circle-range")?.getAttribute("opacity")).toBe("0");
  await render(<QuireProgress key="spin" label="Sync" shape="spinner" />);
  const circle = host.querySelector(".qk-progress__circle")!;
  expect(circle.getAttribute("aria-valuetext")).toBe("Processing");
  expect(document.getElementById(circle.getAttribute("aria-labelledby")!)?.textContent).toBe("Sync");
  expect(host.querySelector(".qk-progress__value")).toBeNull();
});

test("empty and result illustrations expose the same scene semantics and host overrides", async () => {
  await render(<QuireEmptyState id="files" headingLevel={2} title="No files" description="Add one" scene="search" illustrated />);
  expect(host.querySelector("#files")?.getAttribute("aria-labelledby")).toBe("files-title");
  expect(host.querySelector("#files")?.getAttribute("aria-describedby")).toBe("files-description");
  expect(host.querySelector("h2")?.textContent).toBe("No files");
  expect(host.querySelector('[data-illustration="search"] path[stroke-width="5"]')).toBeTruthy();
  await render(<QuireResult status="forbidden" title="Denied" label="  Permission  " illustrated
    illustration={({ status }) => <span>{status}</span>} actions={({ size }) => <button>{size}</button>} />);
  expect(host.querySelector("[role=group]")?.getAttribute("aria-label")).toBe("Permission");
  expect(host.querySelector(".qk-result__illustration")?.textContent).toBe("forbidden");
  expect(host.querySelector("button")?.textContent).toBe("sm");
  expect(host.querySelector("svg")).toBeNull();
});

test("QR export never retains an invalid or unmounted symbol", async () => {
  const ref = createRef<QuireQRCodeHandle>();
  await render(<QuireQRCode value="https://example.test" label="Address" ref={ref} />);
  const handle = ref.current!;
  expect(handle.status).toBe("ready");
  expect(host.querySelector("svg")?.getAttribute("width")).toBe("160");
  await render(<QuireQRCode value={"a".repeat(2400)} label="Address" ref={ref}
    actions={({ status }) => <button disabled={status !== "ready"}>Export</button>} />);
  expect(ref.current?.status).toBe("error");
  expect(host.querySelector("svg")).toBeNull();
  expect(host.querySelector("button")?.disabled).toBe(true);
  await expect(handle.getDataUrl()).rejects.toThrow("mounted");
  await render(null);
  await expect(handle.download()).rejects.toThrow("mounted");
});
