// @vitest-environment happy-dom
import { act, createRef, StrictMode, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { QuireLocaleProvider } from "../src/providers/context";
import {
  QuireChatMessage, QuireChatMessageAction, QuireChatMessageActions, QuireChatMessageBranch, QuireChatMessageList,
  QuireChatMessagePart, QuireChatProcess, QuireChatReasoning, QuireChatTool, type QuireChatMessageListHandle
} from "../src/chat/messages";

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

/** @param tree - Conversation subtree. @returns A committed English-language tree. */
async function render(tree: ReactNode) {
  await act(() => root.render(<StrictMode><QuireLocaleProvider locale="en">{tree}</QuireLocaleProvider></StrictMode>));
}

test("server output preserves plain text and private custom metadata never becomes markup", () => {
  const html = renderToStaticMarkup(<QuireChatMessage author="Author" parts={[
    { id: "a", kind: "text", format: "markdown", text: "<script>test</script>" },
    { id: "b", kind: "custom", name: "Card", fallback: "Unavailable", data: "private-data" }
  ]} />);
  expect(html).toContain("&lt;script&gt;");
  expect(html).toContain("Unavailable");
  expect(html).not.toContain("private-data");
});

test("message keeps a stable custom prefix, announces transitions once and resets on branch changes", async () => {
  const prefix = { id: "a", kind: "custom" as const, name: "Note", fallback: "Note" };
  const custom = vi.fn(() => <input defaultValue="retained" />);
  /** @param text - Current stream. @param selectedId - Active branch. @returns A streaming or interrupted message. */
  function message(text: string, selectedId: string) {
    return <QuireChatMessage messageId="one" author="A" state={text ? "streaming" : "stopped"}
      parts={[prefix, { id: "t", kind: "text", text, state: text ? "streaming" : "stopped" }]}
      branch={{ ids: ["first", "second"], selectedId }} renderCustom={custom} />;
  }
  await render(message("a", "first"));
  const input = host.querySelector("input")!;
  const rendered = custom.mock.calls.length;
  expect(host.querySelector("article > [role=status]")?.textContent).toBe("");
  await render(message("ab", "first"));
  expect(host.querySelector("input")).toBe(input);
  expect(custom).toHaveBeenCalledTimes(rendered);
  await render(message("", "first"));
  expect(host.querySelector("article > [role=status]")?.textContent).toBe("Generation stopped");
  expect(host.querySelector(".qk-chat-part__hint")).toBeNull();
  input.focus();
  await render(message("", "second"));
  expect(host.querySelector("input")).not.toBe(input);
  expect(document.activeElement).toBe(host.querySelector("article"));
  expect(host.querySelector("article > [role=status]")?.textContent).toBe("");
});

test("actions filter by generation state and keep disabled and pressed commands accessible", async () => {
  const action = vi.fn();
  const actions = [
    { id: "retry", label: "Retry" },
    { id: "cancel", label: "Cancel", when: "active" as const },
    { id: "vote", label: "Vote", placement: "more" as const, when: "always" as const, pressed: true }
  ];
  await render(<QuireChatMessageActions state="streaming" messageId="m" partId="p" visibility="hover"
    copyText="draft" actions={actions} onAction={action} />);
  expect(host.querySelector("[data-reveal]")).toBeNull();
  expect(host.querySelector('[aria-pressed="true"]')?.textContent).toBe("Vote");
  expect(host.querySelector(".qk-clipboard")).toBeNull();
  await act(() => host.querySelector("button")!.click());
  expect(action).toHaveBeenCalledExactlyOnceWith({ messageId: "m", partId: "p", actionId: "cancel" });
  await render(<QuireChatMessageAction action={{ id: "pause", label: "Pause", icon: "pause", busy: true }} onAction={action} />);
  await act(() => host.querySelector("button")!.click());
  expect(action).toHaveBeenCalledOnce();
});

test("branch controls request host selection and move focus off a disabled endpoint", async () => {
  const change = vi.fn();
  const ids = ["v1", "v2"];
  await render(<QuireChatMessageBranch messageId="m" branch={{ ids, selectedId: "v1" }} onChange={change} />);
  const next = host.querySelector<HTMLButtonElement>('[data-action-id="next"]')!;
  next.focus();
  await act(() => next.click());
  expect(change).toHaveBeenCalledExactlyOnceWith({ messageId: "m", branchId: "v2" });
  expect(next.disabled).toBe(false);
  await render(<QuireChatMessageBranch messageId="m" branch={{ ids, selectedId: "v2" }} />);
  expect(document.activeElement).toBe(host.querySelector(".qk-chat-branch__position"));
  await render(<QuireChatMessageBranch branch={{ ids: ["x", "x"], selectedId: "x" }} />);
  expect(host.textContent).toContain("Version unavailable");
  expect(host.querySelectorAll("button:disabled")).toHaveLength(2);
});

test("process details remain mounted and tool failures keep recovery actions outside the fold", async () => {
  const action = vi.fn();
  await render(<QuireChatProcess processId="group" title="Review" state="running" actions={<button>Stop</button>}>
    <QuireChatReasoning part={{ kind: "reasoning", id: "r", text: "Summary" }} />
  </QuireChatProcess>);
  const body = host.querySelector(".qk-chat-process__details--steps")!;
  expect(body.textContent).toContain("Summary");
  expect(body.contains(host.querySelector(".qk-chat-process__attention"))).toBe(false);
  await act(() => host.querySelector("button")!.click());
  expect(host.querySelector(".qk-chat-process__details--steps")).toBe(body);
  await render(<QuireChatTool messageId="m" onAction={action} part={{
    kind: "tool", id: "t", title: "Export", state: "failed", error: "Timeout",
    output: "partial", outputTruncated: "Incomplete", actions: [{ id: "retry", label: "Retry" }]
  }} />);
  expect(host.querySelector('.qk-chat-process__attention')?.textContent).toContain("Timeout");
  expect(host.querySelector("pre")?.textContent).toBe("partial");
  expect(host.querySelector(".qk-clipboard")).toBeNull();
  await act(() => host.querySelector<HTMLButtonElement>('[data-action-id="retry"]')!.click());
  expect(action).toHaveBeenCalledExactlyOnceWith({ actionId: "retry", messageId: "m", partId: "t" });
});

test("tools wrap plain text and keep the lines of code", async () => {
  await render(<QuireChatTool defaultOpen part={{
    kind: "tool", id: "t", title: "Read", state: "succeeded", input: "{}", inputLanguage: "json", output: "Plain text"
  }} />);
  const wraps = [...host.querySelectorAll("pre")].map(pre => pre.classList.contains("qk-code-block__viewport--wrap"));
  expect(wraps).toEqual([false, true]);
});

test("part disclosure persists across a stream and resets on new part identity", async () => {
  const part = { kind: "reasoning" as const, text: "Body", id: "1" };
  await render(<QuireChatMessagePart part={{ ...part, state: "streaming" }} />);
  await act(() => host.querySelector("button")!.click());
  await render(<QuireChatMessagePart part={{ ...part, state: "complete" }} />);
  expect(host.querySelector("button")?.getAttribute("aria-expanded")).toBe("true");
  await render(<QuireChatMessagePart part={{ ...part, id: "2" }} />);
  expect(host.querySelector("button")?.getAttribute("aria-expanded")).toBe("false");
});

test("conversation list preserves scopes for attachments, sources, confirmed copies and message actions", async () => {
  const action = vi.fn();
  const copied = vi.fn();
  vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue(undefined);
  await render(<QuireChatMessageList onAttachmentAction={action} onSourceNavigate={action} onAction={action}
    onCopy={copied} messages={[{ messageId: "m", author: "A", copyText: "message", parts: [
      { kind: "attachment", id: "files", items: [{ id: "f", name: "report.pdf", actions: ["download"] }] },
      { kind: "sources", id: "links", sources: [{ id: "s", title: "Guide" }] }
    ], actions: [{ id: "edit", label: "Edit" }] }]} />);
  await act(() => host.querySelector<HTMLButtonElement>('[data-action="download"]')!.click());
  expect(action).toHaveBeenLastCalledWith({ messageId: "m", partId: "files", attachmentId: "f", action: "download" });
  await act(() => host.querySelector<HTMLButtonElement>(".qk-sources button")!.click());
  await act(() => host.querySelector<HTMLButtonElement>(".qk-sources__link")!.click());
  expect(action).toHaveBeenLastCalledWith({ messageId: "m", partId: "links", sourceId: "s" });
  await act(() => host.querySelector<HTMLButtonElement>('[data-action-id="edit"]')!.click());
  expect(action).toHaveBeenLastCalledWith({ messageId: "m", actionId: "edit" });
  await act(() => host.querySelector<HTMLButtonElement>('[data-action-id="copy"]')!.click());
  expect(copied).toHaveBeenCalledExactlyOnceWith({ messageId: "m" });
});

test("reading history opts out of following and a new conversation resets the viewport and local content", async () => {
  const ref = createRef<QuireChatMessageListHandle>();
  const following = vi.fn();
  const older = vi.fn();
  const messages = [{ messageId: "first", author: "A" }, { messageId: "last", author: "B" }];
  /** @param conversationId - Conversation using the same message IDs. @returns A custom message renderer. */
  function list(conversationId: string) {
    return <QuireChatMessageList ref={ref} messages={messages} conversationId={conversationId} onFollowingChange={following}
      hasOlder onLoadOlder={older} renderMessage={({ message, latest }) => <input defaultValue={latest ? "latest" : message.author} />} />;
  }
  await render(list("a"));
  const input = host.querySelector("input")!;
  const viewport = host.querySelector<HTMLElement>(".qk-chat-message-list__viewport")!;
  Object.defineProperties(viewport, { scrollHeight: { value: 900 }, clientHeight: { value: 100 } });
  await act(() => host.querySelector("button")!.click());
  expect(older).toHaveBeenCalledOnce();
  expect(ref.current!.scrollToMessage("missing")).toBe(false);
  await act(() => { expect(ref.current!.scrollToMessage("first")).toBe(true); });
  expect(following).toHaveBeenCalledExactlyOnceWith(false);
  await render(list("a"));
  expect(host.querySelector("input")).toBe(input);
  expect(host.querySelector(".qk-chat-message-list")?.getAttribute("data-following")).toBe("false");
  const jump = host.querySelector<HTMLButtonElement>(".qk-chat-message-list__latest button")!;
  expect(jump.getAttribute("aria-label")).toBe("Jump to latest");
  expect(jump.title).toBe("Jump to latest");
  expect(jump.querySelector('[aria-hidden="true"] svg')).not.toBeNull();
  expect(jump.textContent).toBe("");
  await act(() => jump.click());
  expect(jump.isConnected).toBe(false);
  expect(viewport.scrollTop).toBe(900);
  expect(document.activeElement).toBe(viewport);
  await render(list("b"));
  expect(host.querySelector("input")).not.toBe(input);
  expect(following).toHaveBeenLastCalledWith(true);
});

test("prepending history and appending a reply preserve the native reading anchor", async () => {
  const following = vi.fn();
  const current = { messageId: "now", author: "Author" };
  await render(<QuireChatMessageList messages={[current]} onFollowingChange={following} />);
  const viewport = host.querySelector<HTMLElement>(".qk-chat-message-list__viewport")!;
  const row = host.querySelector<HTMLElement>('[data-message-key="now"]')!;
  Object.defineProperties(viewport, { scrollHeight: { value: 850 }, clientHeight: { value: 120 } });
  let offset = 150;
  vi.spyOn(viewport, "getBoundingClientRect").mockImplementation(() => new DOMRect(0, 0, 300, 120));
  vi.spyOn(row, "getBoundingClientRect").mockImplementation(() => new DOMRect(0, offset - viewport.scrollTop, 300, 90));
  await act(async () => { await new Promise(resolve => window.requestAnimationFrame(resolve)); });
  viewport.scrollTop = 180;
  await act(() => { viewport.dispatchEvent(new Event("scroll")); });
  expect(following).toHaveBeenCalledExactlyOnceWith(false);
  offset += 75;
  await render(<QuireChatMessageList messages={[
    { messageId: "before", author: "A" }, current, { messageId: "after", author: "B" }
  ]} onFollowingChange={following} />);
  await act(async () => { await new Promise(resolve => window.requestAnimationFrame(resolve)); });
  expect(viewport.scrollTop).toBe(255);
  expect(row.getBoundingClientRect().top).toBe(-30);
  expect(following).toHaveBeenCalledOnce();
});

test("more actions use the menu trigger and preserve message identity when selected", async () => {
  const action = vi.fn();
  await render(<QuireChatMessageActions messageId="m" onAction={action}
    actions={[{ id: "details", label: "Details", placement: "more" }]} />);
  const trigger = host.querySelector<HTMLButtonElement>('[data-action-id="more"]')!;
  expect(trigger.getAttribute("aria-label")).toBe("More actions");
  await act(() => trigger.focus());
  await act(async () => {
    trigger.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, cancelable: true, key: "ArrowDown" }));
    await new Promise(resolve => window.requestAnimationFrame(resolve));
  });
  expect(trigger.getAttribute("aria-expanded")).toBe("true");
  const item = document.querySelector<HTMLElement>('[role="menuitem"]')!;
  expect(item.textContent).toBe("Details");
  await act(() => item.click());
  expect(action).toHaveBeenCalledExactlyOnceWith({ messageId: "m", actionId: "details" });
});
