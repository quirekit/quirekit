import { expect, it, vi } from "vitest";
import { createMemorySecretStore, StorageError } from "../../index.js";
import { memoryStorage } from "../../testing/index.js";
import { createStorageSaveSession, createStorageWorkspace, createStorageState } from "../index.js";

/** @returns A folder-backed session with a saved host connection. */
async function fixture() {
  const drive = memoryStorage();
  const workspace = createStorageWorkspace({
    plugins:[drive], secrets:createMemorySecretStore(),
    records:{load:async () => [{id:"drive",plugin:drive.id,values:{},label:"Documents"}], save:async () => {}}
  });
  await workspace.load();
  const select = vi.fn(), browse = vi.fn();
  const task = createStorageSaveSession({workspace,place:{connection:"drive",path:""},
    accept:[".docx"],fileName:"Notes"}, select, browse, createStorageState());
  return {workspace,task,select,browse};
}

it("publishes only the version inspected before the user accepted replacement", async () => {
  const {workspace,task,select} = await fixture();
  const drive = await workspace.open("drive");
  const {entry} = await drive.write("Notes.docx",new Uint8Array([1]),{condition:{type:"absent"}});
  await task.submit();
  expect(select).not.toHaveBeenCalled();
  expect(task.replacing.value?.path).toBe(entry.path);
  await drive.write(entry.path,new Uint8Array([2]),{condition:{type:"unchanged",version:entry.version}});
  await Promise.all([task.replace(),task.replace()]);
  expect(select).toHaveBeenCalledOnce();
  expect(select).toHaveBeenCalledWith(expect.objectContaining({condition:{type:"unchanged",version:entry.version}}));
  task.dispose();
  await workspace.close();
});

it("sends the typed name to the full picker when credentials have expired", async () => {
  const {workspace,task,select,browse} = await fixture();
  vi.spyOn(workspace,"open").mockRejectedValue(new StorageError("unauthenticated","Expired"));
  task.name.value = "Notes 2";
  await task.submit();
  expect(browse).toHaveBeenCalledWith("Notes 2");
  expect(select).not.toHaveBeenCalled();
  task.dispose();
  await workspace.close();
});

it("ignores late inspections when the host dismisses the prompt", async () => {
  const {workspace,task,select,browse} = await fixture();
  const first = task.submit();
  task.dispose();
  await first;
  expect(select).not.toHaveBeenCalled();
  expect(browse).not.toHaveBeenCalled();
  await workspace.close();
});
