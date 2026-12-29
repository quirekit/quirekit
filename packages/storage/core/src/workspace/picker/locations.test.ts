import { expect, it, vi } from "vitest";
import { createMemorySecretStore } from "../../index.js";
import { memoryStorage } from "../../testing/index.js";
import { createStoragePickerSession, createStorageState, createStorageWorkspace, projectStorageLocations, projectStoragePlaces } from "../index.js";
import type { StoragePickerProps } from "./types.js";

/** @returns Configured, unavailable, absent and unbranded providers in a deliberately different order. */
function picker(): StoragePickerProps {
  const base = memoryStorage();
  const workspace = createStorageWorkspace({
    plugins: [
      { ...base, id: "network", name: "Server" },
      { ...base, id: "folder", name: "Folder", isAvailable: () => false },
      { ...base, id: "drive", name: "Drive" },
      { ...base, id: "team", name: "Team" },
    ],
    secrets: createMemorySecretStore(),
    records: { load: async () => [], save: async () => {} },
  });
  return {
    workspace, mode: "open", preferredLocations: ["team", "missing", "drive", "folder"],
    locationDetails: {
      folder: { logo: "/folder.svg", group: "device" },
      drive: { logo: "/drive.png", group: "cloud" },
      team: { logo: "/team.png", group: "cloud" },
      missing: { logo: "/missing.svg", group: "cloud" },
      network: { logo: "/network.svg" },
    }
  };
}

it("keeps host order within groups, hides absent services and preserves disabled names and extra logos", async () => {
  const props = picker();
  const session = createStoragePickerSession(props, {value: "zh-CN"}, vi.fn(), vi.fn(), createStorageState());
  await session.start();
  const choices = projectStorageLocations(props, session.form.value, "zh-CN");
  expect(choices.groups.map(group => [group.title, group.items.map(item => item.logo)])).toEqual([
    ["网盘", ["/team.png", "/drive.png"]], ["这台设备", ["/folder.svg"]]
  ]);
  expect(choices.groups[1]?.items[0]).toMatchObject({name: "Folder（暂不支持）", disabled: true});
  expect(choices.extra).toMatchObject([{id: "network", logo: "/network.svg"}]);
  const plain = projectStorageLocations({...props, locationDetails: undefined}, session.form.value, "en");
  expect(plain.groups.map(group => group.title)).toEqual(["Choose a location"]);
  expect(plain.groups[0]?.items[0]?.logo).toBeUndefined();
  session.dispose();
});

it("identifies an existing connection by provider even if the user renamed it", async () => {
  const {workspace, locationDetails} = picker();
  await workspace.load();
  await workspace.save({plugin: "drive", label: "Invoices", values: {}, secrets: {}});
  const {places} = projectStoragePlaces(workspace, "en", locationDetails);
  expect([...places.values()]).toMatchObject([{label: "Invoices", logo: "/drive.png"}]);
  const props = { workspace, locationDetails, mode: "open" as const, preferredLocations: ["drive"] };
  expect(projectStorageLocations(props, undefined, "en")).toMatchObject({ saved: true, compact: true, footer: false });
  expect(projectStorageLocations(props, undefined, "en", "drive")).toMatchObject({ saved: false, compact: false, footer: true });
  expect(projectStorageLocations({...props, preferredLocations: undefined}, undefined, "en").compact).toBe(false);
});
