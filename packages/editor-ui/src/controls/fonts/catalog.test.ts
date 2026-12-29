import { expect, it, vi } from "vitest";
import { createEditorFontCatalog, editorFontKey, resolveEditorFontPage } from "./catalog";

const serif = { family: "Serif", sourceId: "remote", subsets: ["latin"] };

it("keeps provider identities distinct, filters local scripts, and limits visible rows", async () => {
  const catalog = createEditorFontCatalog<typeof serif>();
  expect(editorFontKey({ ...serif, familyId: "one" })).not.toBe(editorFontKey({ ...serif, familyId: "two" }));
  const rows = [...Array(25).fill(serif), { ...serif, subsets: ["arabic"] }];
  await catalog.search(undefined, undefined, " ser ", ["latin"]);
  expect(resolveEditorFontPage(catalog.snapshot(), rows)).toMatchObject({ total: 25, pages: 2, visible: Array(24).fill(serif) });
  await catalog.changePage(2);
  expect(resolveEditorFontPage(catalog.snapshot(), rows).visible).toEqual([serif]);
});

it("passes script filters to the provider, uses opaque cursors, and preserves the last good page", async () => {
  const catalog = createEditorFontCatalog<typeof serif>();
  const browse = vi.fn().mockResolvedValueOnce({ items: [serif], nextCursor: "next" }).mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValueOnce({ items: [{ ...serif, family: "Other" }] });
  await catalog.search({ search: vi.fn(), browse }, "remote", "ser", ["latin"]);
  expect(catalog.snapshot()).toMatchObject({ exact: false, total: 25 });
  await catalog.changePage(2);
  expect(browse).toHaveBeenLastCalledWith("remote", "ser", 24, "next", ["latin"]);
  expect(catalog.snapshot()).toMatchObject({ page: 1, error: "offline", results: [serif] });
  await catalog.changePage(2);
  expect(catalog.snapshot()).toMatchObject({ page: 2, error: "", exact: true });
  await catalog.changePage(1);
  expect(catalog.snapshot()).toMatchObject({ page: 1, results:[serif] });
  expect(browse).toHaveBeenCalledTimes(3);
});
