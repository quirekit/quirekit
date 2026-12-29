import { describe, expect, it, vi } from "vitest";
import type { ActivityPage, VersionRecord } from "@quirekit/edit-history";
import { createMemoryVersionStore } from "@quirekit/edit-history/memory";
import { createEditorVersionPages } from "./versions";

/** @param documentId - Owning document. @param name - Title. @returns A valid snapshot record. */
async function record(documentId: string, name: string) {
  return createMemoryVersionStore({createId:() => name}).create({documentId, name, epoch:"epoch", sequence:1, trigger:"named"}, {format:"markdown",value:name});
}

describe("version page ownership", () => {
  it("filters foreign records, deduplicates overlapping pages and retries a failed continuation", async () => {
    const newer = await record("doc", "new"), older = await record("doc", "old"), foreign = await record("another", "secret");
    const list = vi.fn().mockResolvedValueOnce({items:[newer,foreign],cursor:"more"})
      .mockRejectedValueOnce(new Error("try again")).mockResolvedValueOnce({items:[newer,older,foreign]});
    const pages = createEditorVersionPages({list}, "doc");
    await pages.load(true);
    expect(pages.getSnapshot().items).toEqual([newer]);
    await pages.load(false);
    expect(pages.getSnapshot()).toMatchObject({failed:true, cursor:"more", items:[newer]});
    await pages.load(false);
    expect(list).toHaveBeenLastCalledWith({documentId:"doc",limit:30,cursor:"more"});
    expect(pages.getSnapshot()).toMatchObject({failed:false, cursor:undefined, items:[newer,older]});
  });

  it("ignores late responses, suppresses overlapping saves and never reloads a disconnected document", async () => {
    let resolve!: (page: ActivityPage<VersionRecord>) => void;
    const pending = new Promise<ActivityPage<VersionRecord>>(done => { resolve = done; });
    const list = vi.fn(() => pending);
    const pages = createEditorVersionPages({list}, "doc");
    const first = pages.load(true);
    const saved = await record("doc", "before");
    const command = vi.fn(async () => saved);
    const saving = pages.save(command);
    const duplicate = pages.save(command);
    pages.disconnect();
    resolve({items:[saved]});
    await first;
    expect(await saving).toBe(false);
    expect(await duplicate).toBe(false);
    expect(list).toHaveBeenCalledOnce();
    expect(command).toHaveBeenCalledOnce();
    expect(pages.getSnapshot().items).toEqual([]);
  });
});
