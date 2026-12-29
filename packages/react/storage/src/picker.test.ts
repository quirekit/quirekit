// @vitest-environment happy-dom
import { act, createElement, StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { createMemorySecretStore } from "@quirekit/storage";
import { memoryStorage } from "@quirekit/storage/testing";
import { createStorageWorkspace, StorageConflict, StoragePicker, StorageSave } from "./index";

afterEach(() => vi.unstubAllGlobals());

/** @returns A host-owned saved connection with one existing document, no network or browser persistence. */
async function fixture() {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT",true);
  const drive = memoryStorage();
  const workspace = createStorageWorkspace({
    plugins:[drive], secrets:createMemorySecretStore(),
    records:{load:async () => [{id:"local",plugin:drive.id,values:{},label:"Documents"}],save:async () => {}}
  });
  await workspace.load();
  const connection = await workspace.open("local");
  const {entry} = await connection.write("Review.docx", new Uint8Array([1,2]), {condition:{type:"absent"}});
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  const events = {onSelect:vi.fn(),onClose:vi.fn()};
  /** Dismiss React portals and release the saved connection after every case. */
  async function dispose() {
    await act(async () => root.unmount());
    await workspace.close();
    host.remove();
  }
  return {root, connection, workspace, entry, events, dispose};
}

/** @param label - Visible action text. @returns The current actionable button in the active dialog. */
function button(label: string) {
  const result = [...document.querySelectorAll("button")].reverse().find(item => item.textContent?.trim() === label);
  if (!result) throw new Error("Missing button: "+label);
  return result;
}

it("loads once after the StrictMode rehearsal and lets an existing connection open its selected entry", async () => {
  const {connection, root, events, entry, dispose} = await fixture();
  const list = vi.spyOn(connection,"list");
  try {
    await act(async () => root.render(createElement(StrictMode,null,
      createElement(StoragePicker,{connection, mode:"open", onCancel:events.onClose, onSelect:events.onSelect}))));
    const item = document.querySelector<HTMLElement>(".storage-entry");
    expect(item?.textContent).toContain(entry.name);
    expect(list).toHaveBeenCalledOnce();
    await act(async () => item!.click());
    expect(events.onSelect).toHaveBeenCalledWith({path:entry.path, entry, condition:{type:"unchanged",version:entry.version}});
  } finally { await dispose(); }
});

it("asks before replacing an existing file and keeps the exact version confirmed by the host", async () => {
  const {root, workspace, events, entry, dispose} = await fixture();
  try {
    await act(async () => root.render(createElement(StorageSave,{workspace, place:{connection:"local",path:""},
      locale:"en", fileName:"Review", accept:[".docx"], onBrowse:vi.fn(), ...events})));
    await act(async () => button("Save").click());
    expect(events.onSelect).not.toHaveBeenCalled();
    await act(async () => button("Replace").click());
    expect(events.onSelect).toHaveBeenCalledWith(expect.objectContaining({
      path:entry.path, record:workspace.records.value[0], condition:{type:"unchanged",version:entry.version}
    }));
  } finally { await dispose(); }
});

it("passes an explicit conflict choice and original entry through the existing host callback", async () => {
  const {root, events, entry, dispose} = await fixture();
  const choose = vi.fn();
  try {
    await act(async () => root.render(createElement(StorageConflict,{current:entry, fileName:entry.name,
      locale:"en", onChoose:choose, onCancel:events.onClose})));
    await act(async () => button("Keep both").click());
    expect(choose).toHaveBeenCalledWith("save-copy",entry);
  } finally { await dispose(); }
});
