// @vitest-environment happy-dom
import { createApp, h, nextTick } from "vue";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { SourceInsertionControls } from "@quirekit/msfe-core";
import EmptyInsert from "./surface.vue";

const dispose: (() => void)[] = [];
afterEach(() => { for (const cleanup of dispose.splice(0)) cleanup(); });

/** @returns The mounted insertion button of one empty line. */
async function mountButton(): Promise<HTMLElement> {
  const host = document.body.appendChild(document.createElement("div"));
  const controls = { editor: { element: host, state: {} }, line: { from: 0, to: 0 }, rect: { left: 100, top: 40, width: 400, height: 28 },
    target: {}, pin: vi.fn(), focus: vi.fn() } as unknown as SourceInsertionControls;
  const app = createApp({ render: () => h(EmptyInsert, { controls, open: false, locale: "zh-CN", mentions: false }) });
  app.mount(host);
  dispose.push(() => { app.unmount(); host.remove(); });
  await nextTick();
  return host.querySelector<HTMLElement>(".md-empty-insert__button")!;
}

describe("empty line insertion button", () => {
  it("keeps the block handle's fixed box instead of following the theme's control height and surface radius", async () => {
    const button = await mountButton();
    expect(button.style.width).toBe("24px");
    expect(button.style.height).toBe("24px");
    expect(button.style.borderRadius).toBe("6px");
  });

  it("centers that fixed box on the empty line", async () => {
    const button = await mountButton();
    expect(button.closest<HTMLElement>(".md-empty-insert")!.style.top).toBe("42px");
  });
});
