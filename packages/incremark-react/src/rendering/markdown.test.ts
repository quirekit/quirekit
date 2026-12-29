// @vitest-environment happy-dom
import { act, createElement as h, useState } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { renderToString, renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import { renderMarkdown as renderCore } from "@quirekit/incremark-core";
import { quireRichProseComponents } from "@quirekit/ui-react";
import { reactAdapter } from "./adapter";
import { Preview } from "./preview";
import { QuireMarkdown, MarkdownStream, parseMarkdown, renderMarkdown, expandedCodeComponents } from "../index";
import type { QuireMarkdownProps, MarkdownComponents, MarkdownComponentProps } from "../index";

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const roots = new Set<Root>();
afterEach(async () => { for (const root of roots) await act(() => root.unmount()); roots.clear(); vi.restoreAllMocks(); });

/** @param props - Accepted initial input. @returns A real React root with a commit helper. */
async function mount(props: QuireMarkdownProps) {
  const dom = document.createElement("div"), root = createRoot(dom); roots.add(root);
  /** @param next - Next committed host input. */
  async function update(next: QuireMarkdownProps): Promise<void> { await act(() => root.render(h(QuireMarkdown, next))); }
  await update(props); return { root, dom, update };
}

/** @param html - Semantic HTML. @returns A comparable tree without React's SSR text separators or instance-specific footnote namespace. */
function canonical(html: string): string {
  return html.replace(/<!--.*?-->/gu, "").replace(/md-_r_\d+_-/gu, "oracle-");
}

it("matches independent complete parsing at every UTF-16 stream prefix", async () => {
  const components = { pre: "pre", img: "img" } as const;
  const content = "[link][late] 🙂\r\n\n[^note] [^note]\n\n`code`\n\n[late]: /first\n[late]: /ignored\n\n[^note]: body [link][late]";
  const reader = await mount({ content: "", components, locale: "en" });
  for (let offset = 1; offset <= content.length; offset++) {
    const prefix = content.slice(0, offset);
    await reader.update({ content: prefix, components, locale: "en", status: "receiving" });
    const oracle = renderToStaticMarkup(h("div", null, renderCore(reactAdapter, parseMarkdown(prefix), "en", "oracle", undefined,
      { components: { ...quireRichProseComponents, ...components } })));
    expect(canonical(reader.dom.firstElementChild!.innerHTML), `prefix ${offset}`).toBe(canonical(oracle.slice(5, -6)));
  }
  expect(reader.dom.querySelector('a[href="/first"]')).not.toBeNull();
  expect(reader.dom.querySelector('a[href="/ignored"]')).toBeNull();
  const anchors = [...reader.dom.querySelectorAll("sup a")];
  expect(anchors).toHaveLength(2); expect(new Set(anchors.map(node => node.id)).size).toBe(2);
  for (const anchor of anchors) expect(reader.dom.querySelector(`[id="${anchor.getAttribute("href")!.slice(1)}"]`)).not.toBeNull();
});

it("keeps the synchronous renderer's native defaults while retaining interactive source blocks", () => {
  const output = renderMarkdown(parseMarkdown("Hello **world**\n\n```ts\nlet ready\n```"), "en");
  const html = renderToStaticMarkup(h("div", null, output));
  expect(html).toContain("<p>Hello <strong>world</strong></p>");
  expect(html).toContain("qk-code-block__toggle");
});

it("updates only the growing paragraph while preserving child local React state", async () => {
  const calls = new Map<number, number>();
  const components: MarkdownComponents = { p: function Paragraph(props: MarkdownComponentProps) {
    const [count, setCount] = useState(0);
    calls.set(props.node.from, (calls.get(props.node.from) ?? 0) + 1);
    return h("p", null, props.children, props.node.from === 0 ? h("button", { onClick: () => setCount(value => value + 1) }, String(count)) : null);
  } };
  let content = "Stable **paragraph**.\n\n".repeat(20) + "Tail";
  const reader = await mount({ content, components }), first = reader.dom.querySelector("p");
  for (let i = 0; i < 5; i++) { content += " grows"; await reader.update({ content, components }); }
  expect(calls.get(0)).toBe(1); expect(calls.get(content.indexOf("Tail"))).toBe(6);
  expect(reader.dom.querySelector("p")).toBe(first);
  await act(() => reader.dom.querySelector("button")!.click());
  expect(reader.dom.querySelector("button")?.textContent).toBe("1"); expect(calls.get(0)).toBe(2);
});

it("status changes do not parse and identity resets the same source's DOM", async () => {
  const update = vi.spyOn(MarkdownStream.prototype, "update");
  const reader = await mount({ content: "Stable", identity: "one", status: "receiving" });
  const initial = update.mock.calls.length, first = reader.dom.querySelector("p");
  await reader.update({ content: "Stable", identity: "one", status: "stopped" });
  expect(update).toHaveBeenCalledTimes(initial); expect(reader.dom.firstElementChild!.getAttribute("data-state")).toBe("stopped");
  expect(reader.dom.querySelector("p")).toBe(first);
  await reader.update({ content: "Stable", identity: "two", status: "complete" });
  expect(reader.dom.querySelector("p")).not.toBe(first);
});

it("supports native/component overrides without leaking node metadata to DOM", async () => {
  const nodes: MarkdownComponentProps["node"][] = [];
  const components: MarkdownComponents = { a: function Link({ node, children, ...attrs }) {
    nodes.push(node); return h("a", { ...attrs, "data-custom-link": "" }, children);
  }, h1: "h2" };
  const reader = await mount({ content: "# Heading\n\n[link](/target)", components });
  expect(reader.dom.querySelector("h2")?.textContent).toBe("Heading");
  expect(reader.dom.querySelector('a[data-custom-link][href="/target"]')).not.toBeNull();
  expect(reader.dom.querySelector("[node]")).toBeNull(); expect(nodes[0]?.type).toBe("Link");
});

it("uses the shared HTML and CSS policy with escaped incomplete islands", async () => {
  const reader = await mount({ content: '<div style="padding: 16px; background: #eef6ff; position: fixed; background-image: url(/load)"><h3>HTML</h3><script>bad()</script><a href="javascript:bad()" onclick="bad()">unsafe</a><img src="javascript:bad()"></div>', html: { styles: "safe" } });
  expect(reader.dom.querySelector("script")).toBeNull(); expect(reader.dom.querySelector("[onclick]")).toBeNull();
  expect(reader.dom.querySelector('a[href^="javascript:"]')).toBeNull(); expect(reader.dom.querySelector('img[src^="javascript:"]')).toBeNull();
  const panel = reader.dom.querySelector("div[style]") as HTMLElement;
  expect(panel.style.padding).toBe("16px"); expect(panel.style.position).toBe(""); expect(panel.style.backgroundImage).toBe("");
  await reader.update({ content: "Text <span>**unfinished", html: true });
  expect(reader.dom.textContent).toContain("<span>");
});

it("keeps metadata collapsed when the document reader opens source blocks", async () => {
  const reader = await mount({ content: "---\ntitle: Report\n---\n\n```ts\nconst ready = true\n```", components: expandedCodeComponents });
  const buttons = reader.dom.querySelectorAll(".qk-prose-source button[aria-expanded]");
  expect(Array.from(buttons, button => button.getAttribute("aria-expanded"))).toEqual(["false", "true"]);
});

it.each([true, false])("preserves custom code children and the local disclosure during streaming (initially open: %s)", async open => {
  const components = {
    ...(open && expandedCodeComponents),
    code: ({ children, node }: MarkdownComponentProps) => h("code", { "data-node": node.type }, children),
  };
  const input = { content: "# Title\n\n```ts\nlet x", locale: "en" as const, identity: "one", components };
  const reader = await mount(input);
  const button = reader.dom.querySelector<HTMLButtonElement>(".qk-code-block__toggle")!;
  const body = reader.dom.querySelector("pre")!;
  expect(button.getAttribute("aria-controls")).toBe(body.id);
  expect(body.hidden).toBe(!open);
  expect(body.querySelector("code")?.getAttribute("data-node")).toBe("FencedCode");
  expect(reader.dom.querySelector("h1.qk-prose-node")?.textContent).toBe("Title");
  await act(() => button.click());
  expect(body.hidden).toBe(open);
  const complete = { ...input, content: input.content + " = 1\n```" };
  await reader.update(complete);
  expect(reader.dom.querySelector("pre")).toBe(body);
  expect(body.hidden).toBe(open);
  expect(body.textContent).toBe("let x = 1");
  await reader.update({ ...complete, identity: "two" });
  expect(reader.dom.querySelector("pre")!.hidden).toBe(!open);
});

it("keeps sanitized preformatted descendants and honors explicit native overrides", async () => {
  const content = '<pre><code class="language-js"><b>const</b> a &lt; b</code></pre>';
  const reader = await mount({ html: true, content, components: expandedCodeComponents });
  expect(reader.dom.querySelector("pre code b")?.textContent).toBe("const");
  expect(reader.dom.querySelector("pre")?.textContent).toBe("const a < b");
  expect(reader.dom.querySelector("[node],[language],[code]")).toBeNull();
  await reader.update({ html: true, content, components: { pre: "pre", code: "samp" } });
  expect(reader.dom.querySelector("pre samp b")?.textContent).toBe("const");
  expect(reader.dom.querySelector(".qk-code-block")).toBeNull();
});

it("preserves ordinary code until a fenced preview has actually closed", async () => {
  const reader = await mount({ content: "```mermaid\ngraph LR\nA-->B" });
  expect(reader.dom.querySelector("pre")?.textContent).toBe("graph LR\nA-->B");
  expect(reader.dom.querySelector(".quire-markdown-preview")).toBeNull();
});

it("keeps the mounted preview for source updates and releases it on a family change", async () => {
  const dom = document.createElement("div"), root = createRoot(dom); roots.add(root);
  const inputs = { kind: "inlineMath" as const, text: "a", source: "$a$" };
  await act(() => root.render(h(Preview, { inputs })));
  const first = dom.querySelector(".msfe-preview-inlineMath");
  expect(first).not.toBeNull();
  await act(() => root.render(h(Preview, { inputs: { ...inputs, text: "b", source: "$b$" } })));
  expect(dom.querySelector(".msfe-preview-inlineMath")).toBe(first);
  await act(() => root.render(h(Preview, { inputs: { ...inputs, kind: "displayMath" } })));
  expect(dom.querySelector(".msfe-preview-inlineMath")).toBeNull();
  expect(dom.querySelectorAll(".msfe-preview-displayMath")).toHaveLength(1);
  const host = dom.firstElementChild!;
  await act(() => root.render(null));
  expect(host.querySelector(".msfe-preview")).toBeNull();
});

it("rechecks external node dependencies and HTML callbacks even with the same state", async () => {
  let allowed = true;
  const content = '<div><a href="/allowed">link</a></div>', policy = { allowLink: () => allowed };
  const reader = await mount({ content, html: policy });
  expect(reader.dom.querySelector('a[href="/allowed"]')).not.toBeNull();
  allowed = false; await reader.update({ content, html: policy });
  expect(reader.dom.querySelector('a[href="/allowed"]')).toBeNull();
  const state = parseMarkdown("paragraph"), renderNodeKey = () => allowed;
  const renderNode: NonNullable<QuireMarkdownProps["renderNode"]> = (_context, node) => node.name === "Paragraph" ? h("p", null, String(allowed)) : undefined;
  await reader.update({ state, renderNode, renderNodeKey }); expect(reader.dom.textContent).toBe("false");
  allowed = true; await reader.update({ state, renderNode, renderNodeKey }); expect(reader.dom.textContent).toBe("true");
});

it.each(["semantic", "source"] as const)("hydrates %s SSR without recoverable errors", async ssr => {
  const props = { content: "# Heading\n\n[link](/safe)\n\n```ts\nconst value = 1\n```", ssr, locale: "en" as const };
  const html = renderToString(h(QuireMarkdown, props)), dom = document.createElement("div"), onRecoverableError = vi.fn();
  dom.innerHTML = html;
  if (ssr === "source") expect(dom.querySelector("pre")?.textContent).toBe(props.content);
  else expect(dom.querySelector("h1")?.textContent).toBe("Heading");
  await act(() => { roots.add(hydrateRoot(dom, h(QuireMarkdown, props), { onRecoverableError })); });
  expect(onRecoverableError).not.toHaveBeenCalled(); expect(dom.querySelector('a[href="/safe"]')).not.toBeNull();
  expect(dom.querySelector("pre code")?.textContent).toBe("const value = 1");
});

it("isolates navigation namespaces for two readers in one root", async () => {
  const dom = document.createElement("div"), root = createRoot(dom); roots.add(root);
  await act(() => root.render(h("div", null, h(QuireMarkdown, { content: "[^n]\n\n[^n]: note" }), h(QuireMarkdown, { content: "[^n]\n\n[^n]: note" }))));
  const links = [...dom.querySelectorAll("sup a")];
  expect(links).toHaveLength(2); expect(links[0]!.getAttribute("href")).not.toBe(links[1]!.getAttribute("href"));
});

it("falls back to the exact host source for conflicting inputs and recovers", async () => {
  const onError = vi.fn(), reader = await mount({ content: "exact source", state: parseMarkdown("other"), onError });
  expect(reader.dom.textContent).toBe("exact source"); expect(onError.mock.calls[0]?.[0].phase).toBe("parse");
  await reader.update({ content: "# recovered", onError }); expect(reader.dom.querySelector("h1")?.textContent).toBe("recovered");
});

it("renders readable code, tasks and tables with the shared prose controls", async () => {
  const reader = await mount({ content: ["- [x] Complete", "", "```js", "alert(1)", "```", "", "| Column |", "| --- |", "| Value |"].join("\n"), locale:"en" });
  expect(reader.dom.querySelector(".qk-prose--compact")).not.toBeNull();
  expect(reader.dom.querySelector(".qk-prose-task-marker[data-qk-not-prose]")).not.toBeNull();
  const button = reader.dom.querySelector<HTMLButtonElement>('.qk-prose-source button[aria-expanded="false"]');
  expect(button).not.toBeNull();
  await act(async () => button?.click());
  expect(reader.dom.querySelector(".qk-prose-source")?.textContent).toContain("alert(1)");
  expect(reader.dom.querySelector("table")?.textContent).toContain("Value");
});
