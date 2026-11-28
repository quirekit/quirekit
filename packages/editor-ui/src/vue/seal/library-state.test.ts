import { expect, it } from "vitest";
import { reactive } from "vue";
import { createBrowserSealLibraryStore } from "@quirekit/seal/browser";
import type { EditorSealLibraryDraft } from "./types";
import { useEditorSealLibrary } from "./library-state";

const draft: EditorSealLibraryDraft = { kind: "signature", name: "签名", png: Uint8Array.of(1), size: { width: 36, height: 12 },
  source: { kind: "typed", text: "王一帅", font: "KaiTi", color: "#000" } };

it("persists creation inputs from reactive forms and edits the same identity", async () => {
  const store = createBrowserSealLibraryStore(undefined), library = useEditorSealLibrary(store, () => "stable");
  library.create("signature");
  await library.save({ ...draft, source: reactive(draft.source) });
  expect(library.items.value[0]).toMatchObject({ id: "stable", name: "签名" });
  library.edit(library.items.value[0]!);
  await library.save({ ...draft, name: "新名称" });
  expect((await store.list())).toHaveLength(1);
  expect(library.items.value[0]).toMatchObject({ id: "stable", name: "新名称" });
});

it("keeps a draft open when storage fails and exposes load failures", async () => {
  const library = useEditorSealLibrary({ list: async () => { throw new Error("读取失败"); }, save: async () => { throw new Error("空间不足"); }, remove: async () => {} }, () => "stable");
  library.create("signature");
  await expect(library.save(draft)).rejects.toThrow("空间不足");
  expect(library.open.value).toBe(true);
  await library.load();
  expect(library.error.value).toBe("读取失败");
});

it("reuses a creation identity when the save succeeds but refreshing the list fails", async () => {
  const store = createBrowserSealLibraryStore(undefined);
  let allocated = 0, fail = true;
  const library = useEditorSealLibrary({ ...store, async list() {
    if (fail) { fail = false; throw new Error("刷新失败"); }
    return store.list();
  } }, () => `id-${++allocated}`);
  library.create("signature");
  await expect(library.save(draft)).rejects.toThrow("刷新失败");
  await library.save(draft);
  expect((await store.list())).toHaveLength(1);
  expect(allocated).toBe(1);
});

it("refuses to recreate an item removed while its edit form was open", async () => {
  const store = createBrowserSealLibraryStore(undefined), library = useEditorSealLibrary(store, () => "stable");
  library.create("signature"); await library.save(draft);
  library.edit(library.items.value[0]!); await store.remove("stable");
  await expect(library.save(draft)).rejects.toThrow("已删除");
  expect(await store.list()).toHaveLength(0);
});
