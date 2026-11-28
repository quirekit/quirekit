// @vitest-environment happy-dom
import { createApp, h, nextTick, ref } from "vue";
import { afterEach, expect, it } from "vitest";
import { QuireMenu } from "@quirekit/ui/vue";
import { EditorUIBlockActions, EditorUIBlockInsertSearch } from "@quirekit/editor-ui/vue/block-rail";

const cleanups: Array<() => void> = [];
afterEach(() => { cleanups.splice(0).reverse().forEach(dispose => dispose()); document.body.replaceChildren(); });

/**
 * Mounts shared block-menu content inside an inline public menu, as Classic's block rail does.
 * @param content - Menu body renderer.
 * @returns Mounted root.
 */
async function mountMenu(content: () => unknown): Promise<HTMLElement> {
  const root = document.createElement("div");
  document.body.append(root);
  const app = createApp({ render: () => h(QuireMenu, { open: true, positioned: false, portalled: false, closeOnSelect: false, ariaLabel: "块操作" },
    { default: content }) });
  app.mount(root);
  cleanups.push(() => { app.unmount(); root.remove(); });
  await nextTick();
  return root;
}

it("keeps copy available when Classic passes no copy flag", async () => {
  // Classic's block rail passes move, cut and delete availability only.
  const root = await mountMenu(() => h(EditorUIBlockActions, { canMoveUp: false, canMoveDown: true, canCut: false, canDelete: false }));
  /** @param label - Visible item text. @returns Whether that menu item is disabled. */
  const disabled = (label: string) => {
    const row = [...root.querySelectorAll('[role="menuitem"]')].find(node => node.textContent?.includes(label));
    expect(row).toBeDefined();
    return row!.hasAttribute("data-disabled") || row!.getAttribute("aria-disabled") === "true";
  };
  expect([disabled("复制"), disabled("剪切"), disabled("上移"), disabled("下移")]).toEqual([false, true, true, false]);
});

it("shows no icon for an insert command that has none while searching", async () => {
  // Classic insert commands without an action icon keep an empty leading slot.
  const query = ref("目");
  const root = await mountMenu(() => h(EditorUIBlockInsertSearch, {
    query: query.value, "onUpdate:query": (value: string) => { query.value = value; }, empty: false,
    entries: [{ value: "toc", label: "目录" }, { value: "heading", label: "目录标题", icon: "heading" }]
  }));
  const icons = [...root.querySelectorAll('[role="menuitem"]')].map(row => row.querySelector(".qk-icon")?.getAttribute("data-icon-name") ?? null);
  expect(icons).toEqual([null, "heading"]);
});
