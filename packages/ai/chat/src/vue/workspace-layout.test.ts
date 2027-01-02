// @vitest-environment happy-dom
import { createApp, h, nextTick, ref } from "vue";
import { expect, it, vi } from "vitest";
import { createAiChatController } from "../session/controller";
import { createChatFixture } from "../session/fixture.test-support";
import { createAiChatMemoryConversationLibrary } from "../conversations/memory";
import type { AiChatLayout } from "../mount/types";
import type { AiChatWorkspaceOptions } from "../types";
import Workspace from "./workspace.vue";

/** @param root - Workspace. @returns Entries of its opened "more" menu. */
async function openMenu(root: ParentNode): Promise<HTMLElement> {
  root.querySelector<HTMLButtonElement>("[data-ai-more-trigger]")!.click();
  return vi.waitFor(() => {
    const menu = [...document.querySelectorAll<HTMLElement>('[role="menu"][data-state="open"]')].at(-1);
    expect(menu).toBeTruthy();
    return menu!;
  });
}

/** @param options - Controller options. @param layouts - Host layouts. @returns Mounted workspace and its layout state. */
function mount(options: AiChatWorkspaceOptions, layouts: readonly AiChatLayout[] = []) {
  const controller = createAiChatController(options), root = document.createElement("div"); document.body.append(root);
  const layout = ref<AiChatLayout>("side");
  const requested = vi.fn((next: AiChatLayout) => { layout.value = next; });
  const app = createApp({ render: () => h(Workspace, { controller, locale: "zh-CN", layout: layout.value, layouts, onLayout: requested }) });
  app.mount(root);
  return { controller, root, layout, requested, async unmount() { app.unmount(); root.remove(); await controller.destroy(); } };
}

it("offers panel positions only for two or more layouts and lists conversations beside the transcript when wide", async () => {
  const fixture = createChatFixture();
  const single = mount(fixture.options);
  expect((await openMenu(single.root)).textContent).not.toContain("面板位置");
  await single.unmount();
  const options = { ...createChatFixture().options, conversations: createAiChatMemoryConversationLibrary(), documentKey: "doc" };
  const view = mount(options, ["side", "wide", "page"]);
  try {
    expect((await openMenu(view.root)).textContent).toContain("面板位置");
    expect(view.root.querySelector("[data-ai-conversation-sidebar]")).toBeNull();
    view.layout.value = "page";
    await nextTick();
    expect(view.root.querySelector(".qk-ai-chat")?.getAttribute("data-layout")).toBe("page");
    await vi.waitFor(() => expect(view.root.querySelector("[data-ai-conversation-sidebar]")).not.toBeNull());
    // The empty conversation of a wide layout centres the composer on the start page.
    expect(view.root.querySelector(".qk-ai-start .qk-ai-chat__composer-region")).not.toBeNull();
  } finally { await view.unmount(); }
});

it("leaves the model picker to the host when told so", async () => {
  const shown = mount(createChatFixture().options);
  expect(shown.root.querySelector("[data-ai-model-trigger]")).not.toBeNull();
  await shown.unmount();
  const hidden = mount({ ...createChatFixture().options, modelSelection: false });
  expect(hidden.root.querySelector("[data-ai-model-trigger]")).toBeNull();
  await hidden.unmount();
});

it("shows the host's portrait before the title", async () => {
  const controller = createAiChatController(createChatFixture().options), root = document.createElement("div");
  const app = createApp({ render: () => h(Workspace, { controller, locale: "zh-CN" }, { avatar: () => h("i", { id: "portrait" }) }) });
  app.mount(root);
  try {
    const bar = root.querySelector(".qk-ai-chat__bar")!;
    expect(bar.firstElementChild?.matches(".qk-ai-chat__avatar:has(#portrait)")).toBe(true);
    expect(bar.children[1]?.className).toContain("qk-ai-chat__identity");
  } finally { app.unmount(); await controller.destroy(); }
});

it("puts a start task's skill in the composer as a command the model reads expanded", async () => {
  const fixture = createChatFixture();
  const view = mount({ ...fixture.options,
    slashCommands: () => [{ id: "deck", label: "幻灯片设计", prompt: "读取技能 deck 并照做。" }],
    startPage: { tasks: [{ id: "create", label: "从零做一份", skill: "deck", prompt: "主题是：" }], templates: [{ id: "t", label: "商务", prompt: "用商务风格" }] } });
  try {
    view.root.querySelector<HTMLButtonElement>('[data-ai-start-task="create"]')!.click();
    await vi.waitFor(() => expect(view.controller.getSnapshot().draft).toBe("/幻灯片设计 主题是："));
    view.controller.setDraft("/幻灯片设计 主题是：骑行");
    await nextTick();
    view.root.querySelector<HTMLButtonElement>(".qk-chat-composer__submit button")!.click();
    await vi.waitFor(() => expect(fixture.options.responder.respond).toHaveBeenCalled());
    expect(vi.mocked(fixture.options.responder.respond).mock.calls[0]![0]).toMatchObject({ prompt: "读取技能 deck 并照做。 主题是：骑行" });
  } finally { await view.unmount(); }
});

it("holds a draft with an image for a model that cannot see it and says why", async () => {
  const fixture = createChatFixture();
  const view = mount(fixture.options);
  try {
    const input = view.root.querySelector<HTMLInputElement>('input[type="file"]')!;
    Object.defineProperty(input, "files", { value: [new File([new Uint8Array([1, 2])], "a.png", { type: "image/png" })], configurable: true });
    input.dispatchEvent(new Event("change"));
    await vi.waitFor(() => expect(view.root.querySelector("[data-ai-attachment-notice]")?.textContent).toContain("当前模型不能看图"));
    view.controller.setDraft("看看这张图");
    await nextTick();
    const submit = view.root.querySelector<HTMLButtonElement>(".qk-chat-composer__submit button")!;
    expect(submit.disabled).toBe(true);
    submit.click();
    await nextTick();
    expect(fixture.options.responder.respond).not.toHaveBeenCalled();
  } finally { await view.unmount(); }
});

it("says so when compacting finds nothing to compact yet", async () => {
  const fixture = createChatFixture({ compact: vi.fn(async () => false), respond: vi.fn(async () => ({ content: "done", context: { tokens: 700, window: 1000 } })) });
  const view = mount(fixture.options);
  try {
    view.controller.setDraft("hello");
    await view.controller.submit();
    await nextTick();
    view.root.querySelector<HTMLButtonElement>("[data-ai-context-trigger]")!.click();
    const compact = await vi.waitFor(() => { const button = document.querySelector<HTMLButtonElement>("[data-ai-compact]"); expect(button).toBeTruthy(); return button!; });
    compact.click();
    await vi.waitFor(() => expect(view.root.querySelector("[data-ai-chat-status]")?.textContent).toContain("暂时没有可压缩的内容"));
  } finally { await view.unmount(); }
});

it("uses one phone conversation and restores the host layout on a larger screen", async () => {
  const query = window.matchMedia("(max-width: 767px)");
  let narrow = true;
  Object.defineProperty(query, "matches", { get: () => narrow });
  const media = vi.spyOn(window, "matchMedia").mockReturnValue(query);
  const boxes = vi.spyOn(HTMLElement.prototype, "getClientRects").mockReturnValue([new DOMRect(0, 0, 1, 1)] as unknown as DOMRectList);
  const view = mount(createChatFixture().options, ["side", "wide", "page"]);
  try {
    view.layout.value = "wide";
    await nextTick();
    const dialog = document.querySelector<HTMLElement>('[role="dialog"][data-ai-chat-workspace]');
    expect(dialog?.dataset.layout).toBe("side");
    expect(dialog?.querySelector('[aria-label="返回文档"]')).toBeTruthy();
    expect((await openMenu(dialog!)).textContent).not.toContain("面板位置");
    expect(view.requested).not.toHaveBeenCalled();
    narrow = false;
    query.dispatchEvent(new Event("change"));
    await nextTick();
    expect(view.root.querySelector("[data-ai-chat-workspace]")).toBe(dialog);
    expect(dialog?.dataset.layout).toBe("wide");
    expect(document.body.textContent).toContain("面板位置");
    expect(view.root.inert).toBeFalsy();
  } finally { await view.unmount(); media.mockRestore(); boxes.mockRestore(); }
});

it("keeps the title and three actions in the header and moves the rest into the menu", async () => {
  const run = vi.fn(), open = vi.fn();
  const view = mount({ ...createChatFixture().options, headerActions: [{ id: "skills", label: "技能库", icon: "bookOpen", run }],
    providerSettings: { open }, providerStatus: { state: "connected", label: { "zh-CN": "已连接", en: "Connected" } } }, ["side", "wide"]);
  try {
    expect([...view.root.querySelectorAll(".qk-ai-chat__header-actions button")].map(button => button.getAttribute("aria-label"))).toEqual(["新对话", "更多", "关闭"]);
    const menu = await openMenu(view.root);
    expect([...menu.querySelectorAll(".qk-menu__label")].map(label => label.textContent)).toEqual(["对话资料", "上下文与用量", "技能库", "回答偏好", "AI 连接", "面板位置"]);
    const usage = [...menu.querySelectorAll<HTMLElement>('[role="menuitem"]')].find(item => item.textContent?.includes("上下文与用量"))!;
    usage.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, pointerType: "mouse" }));
    await nextTick();
    usage.click();
    await vi.waitFor(() => expect(document.body.textContent).toContain("这个对话还没有模型用量"));
  } finally { await view.unmount(); }
});

it("keeps a pinned host action on the title bar", async () => {
  const run = vi.fn();
  const view = mount({ ...createChatFixture().options, headerActions: [{ id: "dock", label: "放到右侧", icon: "panelRight", pinned: true, run },
    { id: "skills", label: "技能库", icon: "bookOpen", run: vi.fn() }], providerStatus: { state: "connected", label: { "zh-CN": "已连接", en: "Connected" } } });
  try {
    const buttons = [...view.root.querySelectorAll<HTMLElement>(".qk-ai-chat__header-actions button")];
    expect(buttons.map(button => button.getAttribute("aria-label"))).toEqual(["放到右侧", "新对话", "更多", "关闭"]);
    buttons[0]!.click();
    expect(run).toHaveBeenCalledOnce();
    const labels = [...(await openMenu(view.root)).querySelectorAll(".qk-menu__label")].map(label => label.textContent);
    expect(labels).toContain("技能库");
    expect(labels).not.toContain("放到右侧");
  } finally { await view.unmount(); }
});

it("shows only the message box until the conversation starts when the host supplies the welcome", async () => {
  const options = { ...createChatFixture().options, conversations: createAiChatMemoryConversationLibrary(), documentKey: "doc" };
  const controller = createAiChatController(options), root = document.createElement("div"); document.body.append(root);
  const app = createApp({ render: () => h(Workspace, { controller, locale: "zh-CN", layout: "page", startView: "composer" }) });
  app.mount(root);
  try {
    await nextTick();
    const parts = [".qk-ai-chat__header", "[data-ai-conversation-sidebar]", ".qk-ai-start", ".qk-ai-chat__resize"];
    expect(parts.map(part => root.querySelector(part))).toEqual(parts.map(() => null));
    const composer = root.querySelector(".qk-ai-chat__composer-region");
    expect(composer).not.toBeNull();
    await controller.ready;
    controller.setDraft("你好");
    await controller.submit();
    await vi.waitFor(() => expect(root.querySelector(".qk-ai-chat__header")).not.toBeNull());
    // The message box the person typed in stays mounted, with its focus and draft.
    expect(root.querySelector(".qk-ai-chat__composer-region")).toBe(composer);
  } finally { app.unmount(); root.remove(); await controller.destroy(); }
});
