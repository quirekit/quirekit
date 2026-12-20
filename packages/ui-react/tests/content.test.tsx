// @vitest-environment happy-dom
import { StrictMode, act, createRef, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { QuireLocaleProvider } from "../src/providers/context";
import {
  QuireAttachment, QuireAttachments, QuireCodeBlock, QuireCodeBlockHeader, QuireDiffViewer, QuireInlineCitation,
  QuireJsonViewer, QuireProsePreview, QuireProseSource, QuireSources, QuireTerminalOutput, type QuireTerminalOutputHandle
} from "../src/content";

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

/** @param tree - Content subtree under test. @returns A committed English UI in strict mode. */
async function render(tree: ReactNode) {
  await act(() => root.render(<StrictMode><QuireLocaleProvider locale="en">{tree}</QuireLocaleProvider></StrictMode>));
}

test("code rows preserve logical lines, annotation priority, scoped colors and raw clipboard text", async () => {
  const code = "  a\r\n\r\n<b>\n";
  const write = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue(undefined);
  const copied = vi.fn();
  await render(<QuireCodeBlock code={code} scheme="dark" filename="a.ts" lineNumbers startLine={7.4}
    highlightedLines={[7]} removedLines={[9]} addedLines={[9]} onCopy={copied}
    navigation={({ contentId }) => <button aria-controls={contentId}>First</button>}
    actions={({ contentProps }) => <span {...contentProps} data-bridge="" />} />);
  const rows = host.querySelectorAll<HTMLElement>(".qk-code-block__line");
  expect(rows).toHaveLength(3);
  expect(rows[0]!.hasAttribute("data-highlighted")).toBe(true);
  expect(rows[2]!.dataset.change).toBe("removed");
  expect(rows[2]!.textContent).toBe("9−<b>");
  expect(host.querySelector("b")).toBeNull();
  expect(host.querySelector<HTMLElement>("[data-bridge]")?.dataset.qkScheme).toBe("dark");
  expect(host.querySelector("button")?.getAttribute("aria-controls")).toBe(host.querySelector("[role=tabpanel]")?.id);
  await act(() => host.querySelector<HTMLButtonElement>(".qk-clipboard button")!.click());
  expect(write).toHaveBeenCalledExactlyOnceWith(code);
  expect(copied).toHaveBeenCalledOnce();
});

test("standalone code headers defer reading editor text to explicit copy", async () => {
  const read = vi.fn(() => "latest");
  const write = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue(undefined);
  await render(<QuireCodeBlockHeader filename="sample.ts" getCode={read} />);
  expect(read).not.toHaveBeenCalled();
  await act(() => host.querySelector("button")!.click());
  expect(write).toHaveBeenCalledExactlyOnceWith("latest");
});

test("controlled disclosure preserves focus and prose source passes normalized metadata", async () => {
  const change = vi.fn();
  /** @param collapsed - Accepted host state. @returns A fenced source in a compact frame. */
  function source(collapsed: boolean) {
    return <QuireProseSource presentation="embedded" language="ts" meta="live" code="value"
      copy={false} collapsed={collapsed} onCollapsedChange={change}>
      {info => <code>{info.language} {info.meta} {info.code}</code>}
    </QuireProseSource>;
  }
  await render(source(false));
  const pre = host.querySelector("pre")!;
  expect(pre.textContent).toBe("ts live value");
  expect(host.querySelector('[data-density="compact"][data-variant="plain"]')).toBeTruthy();
  const toggle = host.querySelector("button")!;
  await act(() => toggle.click());
  expect(change).toHaveBeenCalledExactlyOnceWith(true);
  expect(pre.hidden).toBe(false);
  pre.focus();
  await render(source(true));
  expect(pre.hidden).toBe(true);
  expect(document.activeElement).toBe(toggle);
});

test("embedded source is readable on first visit while document fences remain collapsed", async () => {
  await render(<><QuireProseSource code="fence" /><QuireProseSource presentation="embedded" code="open" />
    <QuireProseSource presentation="embedded" defaultCollapsed code="closed" /></>);
  expect(Array.from(host.querySelectorAll("pre"), pre => pre.hidden)).toEqual([true, false, true]);
});

test("source panel mounts on first request, and both panels keep their state", async () => {
  await render(<QuireProsePreview source={() => <textarea defaultValue="source" />}><input defaultValue="preview" /></QuireProsePreview>);
  const tabs = host.querySelectorAll<HTMLButtonElement>("[role=tab]");
  expect(host.querySelector("textarea")).toBeNull();
  const preview = host.querySelector("input");
  await act(() => tabs[1]!.click());
  const source = host.querySelector("textarea")!;
  source.value = "Edited";
  await act(() => tabs[0]!.click());
  expect(host.querySelector("input")).toBe(preview);
  expect(host.querySelector("textarea")?.value).toBe("Edited");
});

test("terminal separates safe spans from raw copy and follows the tail only while requested", async () => {
  const ref = createRef<QuireTerminalOutputHandle>();
  const raw = "\x1b[31m<em>Warning</em>\x1b[0m";
  const chunks = [{ id: "a", stream: "stderr" as const, text: raw }];
  await render(<QuireTerminalOutput ref={ref} chunks={chunks} />);
  expect(host.querySelector('[data-stream="stderr"][data-color="red"]')?.textContent).toBe("<em>Warning</em>");
  expect(host.querySelector("em")).toBeNull();
  const viewport = host.querySelector<HTMLElement>(".qk-terminal-output__viewport")!;
  Object.defineProperty(viewport, "scrollHeight", { value: 500 });
  await act(() => { viewport.dispatchEvent(new Event("scroll")); });
  await render(<QuireTerminalOutput ref={ref} chunks={[...chunks, { id: "b", stream: "stdout", text: "done" }]} />);
  expect(viewport.scrollTop).toBe(0);
  expect(host.querySelector(".qk-terminal-output__follow")).toBeTruthy();
  await act(() => ref.current!.scrollToLatest());
  expect(viewport.scrollTop).toBe(500);
  await act(() => host.querySelector("button")!.click());
  expect(host.querySelector("pre")?.textContent).toContain("\\x1b[31m");
  await render(<QuireTerminalOutput chunks={chunks} truncated="Host truncated" />);
  expect(host.querySelector(".qk-clipboard")).toBeNull();
});

test("JSON viewer pages entries, escapes markup, and resets expanded source on replacement", async () => {
  await render(<QuireJsonViewer source='{"one":"<b>safe</b>","two":null,"three":3}' pageSize={1} />);
  expect(host.querySelectorAll(".qk-json-viewer__scalar")).toHaveLength(1);
  expect(host.querySelector("b")).toBeNull();
  await act(() => host.querySelector<HTMLButtonElement>(".qk-json-viewer__more")!.click());
  expect(host.querySelector('[data-kind="null"]')?.textContent).toBe("null");
  await render(<QuireJsonViewer source="1234567" maxTreeCharacters={3} />);
  expect(host.querySelector("pre")?.textContent).toBe("123\n…");
  await act(() => host.querySelector<HTMLButtonElement>(".qk-json-viewer__expand-source")!.click());
  expect(host.querySelector("pre")?.textContent).toBe("1234567");
  await render(<QuireJsonViewer source="987654" maxTreeCharacters={3} />);
  expect(host.querySelector("pre")?.textContent).toBe("987\n…");
  await render(<QuireJsonViewer source="{" />);
  expect(host.querySelector(".qk-json-viewer__fallback")).toBeTruthy();
});

test("diff preview centers changes, keeps line numbers, and falls back for mismatched counts", async () => {
  const patch = "--- a/a\n+++ b/a\n@@ -10,5 +10,5 @@\n a\n b\n-old\n+new\n c\n d";
  await render(<QuireDiffViewer patch={patch} maxVisibleLines={2} />);
  expect(host.querySelector(".qk-diff-viewer__totals")?.textContent).toBe("+1 −1");
  expect(host.querySelector('[data-kind="removed"]')?.textContent).toBe("12−old");
  expect(host.querySelector('[data-kind="added"]')?.textContent).toBe("12+new");
  await act(() => host.querySelector<HTMLButtonElement>(".qk-diff-viewer__reveal")!.click());
  expect(host.querySelectorAll(".qk-diff-viewer__line")).toHaveLength(6);
  await act(() => host.querySelector<HTMLButtonElement>(".qk-diff-viewer__hunk-toggle")!.click());
  expect(host.querySelector(".qk-diff-viewer__hunk-body")).toBeNull();
  await render(<QuireDiffViewer patch={patch.slice(0, -3)} />);
  expect(host.querySelector(".qk-diff-viewer__fallback")).toBeTruthy();
});

test("sources never visit a URL directly and unavailable entries stay inert", async () => {
  const navigate = vi.fn();
  const sources = [{ id: "a", title: "Guide", href: "https://example.test" }, { id: "b", title: "Draft", unavailable: true }];
  await render(<QuireSources sources={sources} defaultOpen onNavigate={navigate} />);
  const links = host.querySelectorAll<HTMLButtonElement>(".qk-sources__link");
  await act(() => { links[0]!.click(); links[1]!.click(); });
  expect(navigate).toHaveBeenCalledExactlyOnceWith({ sourceId: "a", href: "https://example.test" });
  expect(host.querySelector("a")).toBeNull();
  await render(<QuireSources sources={[]} />);
  expect(host.childElementCount).toBe(0);
});

test("inline citations keep server paragraphs valid and open a portalled quote only on demand", async () => {
  const navigate = vi.fn();
  const citation = <p>Text<QuireInlineCitation label="1" source={{ id: "a", title: "Guide", quote: "Quoted" }}
    onNavigate={navigate} /></p>;
  expect(renderToStaticMarkup(citation)).not.toContain("<div");
  await render(citation);
  await act(() => host.querySelector("button")!.click());
  expect(document.querySelector("blockquote")?.textContent).toBe("Quoted");
  await act(() => document.querySelector<HTMLButtonElement>(".qk-inline-citation__content button")!.click());
  expect(navigate).toHaveBeenCalledExactlyOnceWith({ sourceId: "a" });
});

test("attachments restrict transfer actions, keep originals off the network, and restore deletion focus", async () => {
  const action = vi.fn();
  await render(<QuireAttachment item={{ id: "p", name: "PDF.pdf", url: "/never", state: "uploading", progress: 125,
    actions: ["retry", "remove", "open", "remove"] }} onAction={action} />);
  expect(host.querySelector("img")).toBeNull();
  expect(host.querySelectorAll("[data-action]")).toHaveLength(1);
  expect(host.querySelector(".qk-attachment__status")?.textContent).toContain("100%");
  await act(() => host.querySelector("button")!.click());
  expect(action).toHaveBeenCalledExactlyOnceWith({ action: "remove", attachmentId: "p" });
  const items = ["a", "b"].map(id => ({ id, name: id, actions: ["remove"] as const }));
  await render(<QuireAttachments items={items} />);
  const [first, second] = host.querySelectorAll("button");
  first!.focus();
  await render(<QuireAttachments items={items.slice(1)} />);
  expect(document.activeElement).toBe(second);
  await render(<QuireAttachments items={[]} />);
  expect(document.activeElement).toBe(host.querySelector(".qk-attachments"));
});

test("wrapped attachments keep image actions over the thumbnail and file actions on the card", async () => {
  vi.spyOn(HTMLImageElement.prototype, "complete", "get").mockReturnValue(false);
  await render(<QuireAttachments layout="wrap" items={[
    { id: "pic", name: "cover.png", mediaType: "image/png", url: "/cover.png", actions: ["download"] },
    { id: "doc", name: "report.pdf", actions: ["open"] }
  ]} />);
  expect(host.querySelector(".qk-attachments")?.getAttribute("data-layout")).toBe("wrap");
  expect(host.querySelector("[data-action=download]")?.hasAttribute("data-overlay")).toBe(true);
  expect(host.querySelector("[data-action=open]")?.hasAttribute("data-overlay")).toBe(false);
  expect(host.querySelector("[data-qk-horizontal-strip]")?.getAttribute("data-enabled")).toBe("false");
});

test("thumbnail errors preserve file actions and reset on source changes", async () => {
  vi.spyOn(HTMLImageElement.prototype, "complete", "get").mockReturnValue(false);
  const item = { id: "a", name: "photo.png", mediaType: "image/png", thumbnailUrl: "/small.png", url: "/large.png" };
  await render(<QuireAttachment item={item} />);
  expect(host.querySelector("img")?.getAttribute("src")).toBe("/small.png");
  await act(() => { host.querySelector("img")!.dispatchEvent(new Event("error")); });
  expect(host.querySelector(".qk-attachment")?.getAttribute("data-preview-failed")).toBe("true");
  const failed = host.querySelector("img");
  await act(() => host.querySelector<HTMLButtonElement>(".qk-attachment__preview button")!.click());
  expect(host.querySelector("img")).not.toBe(failed);
  await render(<QuireAttachment item={{ ...item, thumbnailUrl: "/updated.png" }} />);
  expect(host.querySelector(".qk-attachment")?.getAttribute("data-preview-failed")).toBe("false");
});
