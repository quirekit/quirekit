// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import type { AiChatController, AiChatSnapshot } from "@quirekit/ai-chat/session";
import { DocumentHeader } from "./header";

it("shows the host's portrait before the title, except on phones", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const container = document.createElement("div"), root = createRoot(container);
  const base = { open: vi.fn(), onClose: vi.fn(), controller: { options: {} } as unknown as AiChatController, state: {} as AiChatSnapshot, locale: "zh-CN" as const,
    directory: { layout: "side", title: "", listed: false, switchLabel: "" } as never, avatar: createElement("i", { id: "portrait" }) };
  try {
    await act(() => root.render(createElement(DocumentHeader, { ...base, phone: false })));
    const bar = container.querySelector(".qk-ai-chat__bar")!;
    expect(bar.firstElementChild?.matches(".qk-ai-chat__avatar:has(#portrait)")).toBe(true);
    expect(bar.children[1]?.className).toContain("qk-ai-chat__identity");
    await act(() => root.render(createElement(DocumentHeader, { ...base, phone: true })));
    expect(container.querySelector("#portrait")).toBeNull();
  } finally {
    await act(() => root.unmount());
    vi.unstubAllGlobals();
  }
});
