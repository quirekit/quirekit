import { expect, it, vi } from "vitest";
import { createMemorySecretStore } from "../index.js";
import { memoryStorage } from "../testing/index.js";
import { createStorageState, createStorageWorkspace, createStoragePickerSession } from "./index.js";

it("does not open a drive when its picker was closed before saved places loaded", async () => {
  const drive = memoryStorage();
  const open = vi.spyOn(drive, "connect");
  const workspace = createStorageWorkspace({
    plugins:[drive], secrets:createMemorySecretStore(),
    records:{load:async () => [{id:"local",plugin:drive.id,values:{},label:"Documents"}],save:async () => {}}
  });
  const state = createStorageState();
  const picker = createStoragePickerSession({workspace,mode:"open",start:{connection:"local"}}, {value:"en"}, vi.fn(), vi.fn(), state);
  const ready = picker.start();
  picker.dispose();
  await ready;
  expect(open).not.toHaveBeenCalled();
  expect(picker.listing.connection.value).toBeUndefined();
});

it("shares the folder selection and save target without a mounted component", async () => {
  const drive = memoryStorage();
  const workspace = createStorageWorkspace({
    plugins:[drive], secrets:createMemorySecretStore(),
    records:{load:async () => [{id:"local",plugin:drive.id,values:{},label:"Documents"}],save:async () => {}}
  });
  const state = createStorageState();
  const selected = vi.fn(), notify = vi.fn();
  const release = state.subscribe(notify);
  const picker = createStoragePickerSession({workspace,mode:"save",accept:[".docx"],fileName:"Plan",start:{connection:"local"}},
    {value:"en"}, selected, vi.fn(), state);
  await picker.start();
  await vi.waitFor(() => expect(picker.ready.value).toBe(true));
  await picker.createFolder("Weekly");
  await vi.waitFor(() => expect(picker.listing.loading.value).toBe(false));
  expect(notify).toHaveBeenCalled();
  await picker.submit();
  expect(selected).toHaveBeenCalledWith(expect.objectContaining({path:"Weekly/Plan.docx"}));
  picker.dispose();
  release();
  await workspace.close();
});

it("enters an opted-in device without choosing a name, writing a file or making a duplicate", async () => {
  const drive = memoryStorage();
  const records = { load: async () => [], save: vi.fn() };
  const workspace = createStorageWorkspace({ plugins: [drive], secrets: createMemorySecretStore(), records });
  const selected = vi.fn();
  const picker = createStoragePickerSession({
    workspace, mode: "save", fileName: "Delivery.md", preferredLocations: [drive.id],
    quickLocations: { [drive.id]: "On this device only" },
  }, { value: "en" }, selected, vi.fn(), createStorageState());
  await picker.start();
  await picker.chooseLocation(drive.id);
  await vi.waitFor(() => expect(picker.ready.value).toBe(true));
  const first = picker.current.value;
  expect(first?.plugin).toBe(drive.id);
  expect(picker.form.value).toBeUndefined();
  expect(picker.fileName.value).toBe("Delivery.md");
  picker.edit();
  expect(picker.form.value?.record?.id).toBe(first?.id);
  picker.back();
  picker.add();
  await picker.chooseLocation(drive.id);
  await vi.waitFor(() => expect(picker.ready.value).toBe(true));
  expect(picker.current.value).toBe(first);
  expect(records.save).toHaveBeenCalledOnce();
  expect(picker.listing.entries.value).toEqual([]);
  picker.dispose();
  expect(selected).not.toHaveBeenCalled();
  await workspace.close();
});
