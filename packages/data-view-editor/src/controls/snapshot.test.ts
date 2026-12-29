import { describe, expect, it, vi } from "vitest";
import { createDataView, createSnapshotDataSource } from "@quirekit/data-view";
import { readDataViewSnapshot } from "./snapshot";

describe("external snapshots", () => {
  const source = createDataView("snapshot");
  if (source.source.kind !== "inline") throw new Error("Expected inline data");
  const data = source.source.dataset;
  const embed = {...source, source:{kind:"resource" as const, datasetId:data.id, ref:"test"}};

  it("releases the external session immediately after binding the described revision", async () => {
    const session = createSnapshotDataSource(data), dispose = vi.spyOn(session,"dispose");
    const signal = new AbortController().signal;
    await expect(readDataViewSnapshot(embed, {open:async () => session}, signal)).resolves.toEqual(data);
    expect(dispose).toHaveBeenCalledOnce();
  });

  it("does not read inconsistent pages as a complete table", async () => {
    const session = createSnapshotDataSource(data), info = await session.describe();
    const snapshot = vi.spyOn(session,"snapshot");
    const dispose = vi.spyOn(session,"dispose");
    session.describe = async () => ({...info, capabilities:{...info.capabilities, consistentSnapshot:false}});
    await expect(readDataViewSnapshot(embed, {open:async () => session}, new AbortController().signal)).resolves.toBeNull();
    expect(snapshot).not.toHaveBeenCalled();
    expect(dispose).toHaveBeenCalledOnce();
  });

  it("drops late sessions after the editor has left", async () => {
    const session = createSnapshotDataSource(data), controller = new AbortController();
    const describe = vi.spyOn(session,"describe"), dispose = vi.spyOn(session,"dispose");
    const result = readDataViewSnapshot(embed, {open:async () => session}, controller.signal);
    controller.abort();
    await expect(result).rejects.toMatchObject({name:"AbortError"});
    expect(describe).not.toHaveBeenCalled();
    expect(dispose).toHaveBeenCalledOnce();
  });
});
