// @vitest-environment happy-dom
import {act,createElement} from "react";
import {createRoot} from "react-dom/client";
import {describe,expect,it,vi} from "vitest";
import {AiDocumentAssistant} from "./assistant";
import type {AiDocumentAssistantProps} from "./types";

const ask = vi.hoisted(() => vi.fn(async (_text:string) => true));
vi.mock("../workspace",() => ({AiChatWorkspace:() => null}));
vi.mock("@quirekit/ai-assistant/headless",() => ({
  createQuireAiDocumentSession:(_options:unknown,attach:(controller:object)=>()=>void) => {
    const detach = attach({});
    return {ask,destroy:detach};
  }
}));

describe("document assistant host requests",() => {
  it("rejects hidden, replaced or disposed sessions even when the old sender was retained",async () => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT",true);
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    const ready = vi.fn<(request:((text:string)=>Promise<boolean>)|undefined)=>void>();
    const base = {locale:"en",connection:vi.fn(),onAskReady:ready} as unknown as AiDocumentAssistantProps;
    try {
      await act(() => root.render(createElement(AiDocumentAssistant,{...base,createDocument:vi.fn()})));
      const first = ready.mock.lastCall?.[0];
      expect(first).toBeTypeOf("function");
      expect(await first!("initial")).toBe(true);
      container.hidden=true;
      expect(await first!("hidden")).toBe(false);
      container.hidden=false;
      const updated = vi.fn<typeof ready>();
      await act(() => root.render(createElement(AiDocumentAssistant,{...base,onAskReady:updated,createDocument:vi.fn()})));
      expect(updated.mock.calls).toHaveLength(1);
      const replacement = updated.mock.lastCall?.[0];
      expect(await first!("stale")).toBe(false);
      expect(await replacement!("current")).toBe(true);
      await act(() => root.render(null));
      expect(updated.mock.lastCall?.[0]).toBeUndefined();
      expect(await replacement!("closed")).toBe(false);
      expect(ask.mock.calls).toEqual([["initial"],["current"]]);
    } finally {
      await act(() => root.unmount());
      container.remove();
      vi.unstubAllGlobals();
    }
  });
});

it("replaces a session when a stable SDK changes documents or storage but keeps it through layout changes", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  const ready = vi.fn<(request:((text:string)=>Promise<boolean>)|undefined)=>void>();
  const base = { locale:"en", connection:vi.fn(), createDocument:vi.fn(), onAskReady:ready } as unknown as AiDocumentAssistantProps;
  try {
    /** @param documentKey - Active document. @param database - Host library. @param layout - Host panel position. */
    async function render(documentKey:string, database:string, layout:"side"|"wide") {
      await act(() => root.render(createElement(AiDocumentAssistant, {...base, documentKey, conversationDatabase:{database}, layout})));
    }
    await render("one","personal","side");
    const first = ready.mock.lastCall?.[0];
    await render("one","personal","wide");
    expect(ready.mock.lastCall?.[0]).toBe(first);
    await render("two","personal","wide");
    expect(await first!("previous document")).toBe(false);
    const personal = ready.mock.lastCall?.[0];
    expect(await personal!("current document")).toBe(true);
    await render("two","shared","wide");
    expect(await personal!("previous library")).toBe(false);
    expect(await ready.mock.lastCall?.[0]?.("current library")).toBe(true);
  } finally {
    await act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  }
});
