// @vitest-environment happy-dom
import { afterEach, expect, it } from "vitest";
import { createApp, nextTick } from "vue";
import * as core from "@quirekit/data-view";
import Dialog from "./dialog.vue";

const cleanup: (() => void)[] = [];
afterEach(() => { cleanup.splice(0).forEach(dispose => dispose()); document.body.innerHTML = ""; });

/** @returns Open dialog over one record, and whether it asked to close. */
async function open() {
  const initial = core.createDataView("escape");
  if (initial.source.kind !== "inline") throw new Error("Expected inline data");
  const value = core.applyDataViewOperations(initial, [{type: "insert-record", record: {id: "a", values: {title: "设计", status: "todo"}}}],
    {baseRevision: initial.source.dataset.revision, revision: "ready"});
  const state = {released: false};
  const host = document.body.appendChild(document.createElement("div"));
  const app = createApp(Dialog, {ownerDocument: document, request: {value, commit: () => ({accepted: true}), release() {}}, onClose: () => { state.released = true; }});
  app.mount(host); cleanup.push(() => { app.unmount(); host.remove(); });
  await expect.poll(() => document.querySelector("[data-dv-table-cell]")).not.toBeNull();
  return state;
}

/** @param target - Focus owner. @param key - Native key. */
function press(target: Element, key: string): void {
  target.dispatchEvent(new KeyboardEvent("keydown", {key, bubbles: true, cancelable: true}));
}

/** @param field - Stable column. @returns The cell of record "a". */
const cell = (field: string) => [...document.querySelectorAll<HTMLElement>("[data-dv-table-cell]")]
  .find(element => element.dataset.recordId === "a" && element.dataset.fieldId === field)!;

it("keeps the dialog open on Escape once a cell edit is committed, and closes it when nothing changed", async () => {
  const unchanged = await open();
  press(document.activeElement ?? document.body, "Escape");
  await expect.poll(() => unchanged.released).toBe(true);
  cleanup.splice(0).forEach(dispose => dispose());

  const changed = await open();
  cell("title").querySelector("button")!.click(); await nextTick();
  const editor = cell("title").querySelector("input")!;
  editor.value = "开发"; editor.dispatchEvent(new Event("input", {bubbles: true})); await nextTick();
  press(editor, "Enter"); await nextTick();
  press(document.activeElement ?? document.body, "Escape");
  await new Promise(resolve => setTimeout(resolve, 50));
  expect(changed.released).toBe(false);
  expect(document.querySelector(".data-view-dialog")).not.toBeNull();
}, 20_000);
