// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { createApp, h, nextTick } from "vue";
import type { App } from "vue";
import { StorageError, createMemorySecretStore } from "@quirekit/storage";
import type { StorageConnectionRecord, StoragePlugin } from "@quirekit/storage";
import { memoryStorage } from "@quirekit/storage/testing";
import { createStorageWorkspace } from "../workspace/index.js";
import type { StorageWorkspace } from "../workspace/index.js";
import Save from "../save/save.vue";
import type { StoragePlace } from "../workspace/index.js";
import Picker from "./picker.vue";
import type { StoragePickerProps, StorageSelection } from "@quirekit/storage/workspace";

let app: App | undefined;
afterEach(() => {
  app?.unmount();
  document.body.innerHTML = "";
});

/**
 * @param plugin - Storage to offer.
 * @param connected - Whether a saved connection exists.
 * @returns Workspace over that storage.
 */
function workspaceOf(plugin: StoragePlugin, connected = true): StorageWorkspace {
  let saved: readonly StorageConnectionRecord[] = connected ? [{ id: "one", plugin: plugin.id, label: "Team files", values: {} }] : [];
  let place: StoragePlace | undefined;
  return createStorageWorkspace({ plugins: [plugin], secrets: createMemorySecretStore(),
    records: { load: async () => saved, save: async next => { saved = next; }, defaultPlace: { load: async () => place, save: async next => { place = next; } } } });
}

/** @returns Memory storage with one document, one picture and one folder. */
async function files(): Promise<StoragePlugin> {
  const plugin = memoryStorage();
  const connection = await plugin.connect({ values: {}, secret: async () => undefined, storeSecret: async () => {}, fetch, interactive: false, verify: false });
  for (const path of ["report.docx", "photo.png", "archive/old.docx"]) await connection.write(path, new Uint8Array([1]), { condition: { type: "absent" } });
  return plugin;
}

/**
 * @param props - Dialog inputs; without a start the dialog shows the saved connection.
 * @returns Confirmed selections.
 */
function mount(props: StoragePickerProps): StorageSelection[] {
  const selections: StorageSelection[] = [];
  app = createApp({ render: () => h(Picker, { locale: "en", accept: [".docx"], start: { connection: "one" }, ...props, onSelect: (selection: StorageSelection) => selections.push(selection) }) });
  app.mount(document.body.appendChild(document.createElement("div")));
  return selections;
}

/** @param text - Text expected in the page. */
async function seen(text: string): Promise<void> {
  await vi.waitFor(() => expect(document.body.textContent).toContain(text));
  await nextTick();
}

/**
 * @param label - Visible text.
 * @param selector - Elements to search.
 * @returns Last matching element, which belongs to the topmost dialog.
 */
function named(label: string, selector = "button"): HTMLElement {
  const found = [...document.querySelectorAll<HTMLElement>(selector)].filter(element => element.textContent?.trim() === label).at(-1);
  if (found === undefined) throw new Error(`No ${selector} "${label}".`);
  return found;
}

/** @param name - Listed file or folder. */
function pick(name: string): void {
  document.querySelector<HTMLElement>(`[role=option][aria-label="${name}"]`)!.click();
}

/** Submits the dialog the way Enter or the main button does. */
function submit(): void {
  document.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
}

describe("StoragePicker", () => {
  it("opens the chosen file with the version that was listed", async () => {
    const workspace = workspaceOf(await files());
    const selections = mount({ workspace, mode: "open" });
    await seen("report.docx");
    expect(document.querySelector('[aria-label="photo.png"]')?.getAttribute("aria-disabled")).toBe("true");
    pick("report.docx");
    await nextTick();
    submit();
    await vi.waitFor(() => expect(selections).toHaveLength(1));
    expect(selections[0]).toMatchObject({ path: "report.docx", record: { id: "one" }, condition: { type: "unchanged", version: selections[0]!.entry!.version } });
  });

  it("selects no storage until the user picks one", async () => {
    mount({ workspace: workspaceOf({ ...await files(), description: "Kept in memory." }), mode: "open", start: undefined });
    await seen("Choose a storage");
    const option = document.querySelector<HTMLElement>('[role=option][aria-label="Team files"]')!;
    expect(option.getAttribute("aria-selected")).not.toBe("true");
    expect((named("Open") as HTMLButtonElement).disabled).toBe(true);
    named("Add storage").click();
    await seen("Test and save");
    named("Back").click();
    await seen("Choose a storage");
    pick("Team files");
    await seen("report.docx");
  });

  it("asks for the kind of a new storage when there are several", async () => {
    const plugin = await files();
    const workspace = createStorageWorkspace({ plugins: [plugin, { ...plugin, id: "other", name: "Other" }], secrets: createMemorySecretStore(),
      records: { load: async () => [], save: async () => {} } });
    mount({ workspace, mode: "open", start: undefined });
    await seen("Choose a storage");
    expect((named("Test and save") as HTMLButtonElement).disabled).toBe(true);
  });

  it("enters folders and saves a new file there with the preferred extension", async () => {
    const selections = mount({ workspace: workspaceOf(await files()), mode: "save", fileName: "plan" });
    await seen("archive");
    pick("archive");
    await seen("old.docx");
    submit();
    await vi.waitFor(() => expect(selections).toHaveLength(1));
    expect(selections[0]).toMatchObject({ path: "archive/plan.docx", condition: { type: "absent" } });
    expect(selections[0]!.entry).toBeUndefined();
  });

  it("creates a folder and enters it, also while opening a file", async () => {
    mount({ workspace: workspaceOf(await files()), mode: "open" });
    await seen("report.docx");
    document.querySelector<HTMLElement>('button[aria-label="New folder"]')!.click();
    await nextTick();
    const input = document.querySelector<HTMLInputElement>('input[aria-label="New folder"]')!;
    input.value = "Contracts";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    await nextTick();
    named("Create").click();
    await vi.waitFor(() => expect(document.body.textContent).not.toContain("report.docx"));
    await seen("Contracts");
    expect(document.querySelector('input[aria-label="New folder"]')).toBeNull();
  });

  it("asks before replacing a file and then replaces only that version", async () => {
    const selections = mount({ workspace: workspaceOf(await files()), mode: "save", fileName: "report.docx" });
    await seen("photo.png");
    submit();
    await seen("Replace the existing file?");
    expect(selections).toHaveLength(0);
    named("Replace").click();
    expect(selections[0]?.condition).toMatchObject({ type: "unchanged" });
  });

  it("starts with the connection form when nothing is connected", async () => {
    const workspace = workspaceOf(await files(), false);
    mount({ workspace, mode: "open" });
    await seen("Test and save");
    submit();
    await seen("report.docx");
    expect(workspace.records.value).toMatchObject([{ plugin: "memory", label: "Memory" }]);
  });

  it("shows the host's notice only for the storage it is about", async () => {
    const connectNotices = { memory: { text: "Files pass through our server.", link: { label: "Privacy policy", url: "/privacy/" } }, other: { text: "Not this one." } };
    const plugin = memoryStorage();
    mount({ workspace: workspaceOf(plugin, false), mode: "open", connectNotices: { ...connectNotices, [plugin.id]: connectNotices.memory } });
    await seen("Files pass through our server.");
    expect(named("Privacy policy", "a").getAttribute("href")).toBe("/privacy/");
    expect(document.body.textContent).not.toContain("Not this one.");
  });

  it("helps with the sign-in of a service and drops pasted blanks", async () => {
    const plugin: StoragePlugin = { ...await files(), id: "drive", name: "Drive", fields: [
      { name: "username", type: "text", label: "Account", required: true, autocomplete: "username" },
      { name: "password", type: "secret", label: "App password", required: true, autocomplete: "current-password", link: { label: "Create one", url: "https://drive.test/passwords" } }
    ] };
    const workspace = workspaceOf(plugin, false);
    mount({ workspace, mode: "open" });
    await seen("App password");
    const link = named("Create one", "a") as HTMLAnchorElement;
    expect([link.href, link.target, link.rel]).toEqual(["https://drive.test/passwords", "_blank", "noopener noreferrer"]);
    for (const [token, value] of [["username", " me@example.com "], ["current-password", "secret"]] as const) {
      const input = document.querySelector<HTMLInputElement>(`input[autocomplete=${token}]`)!;
      input.value = value;
      input.dispatchEvent(new Event("input", { bubbles: true }));
    }
    await nextTick();
    submit();
    await seen("report.docx");
    expect(workspace.records.value).toMatchObject([{ plugin: "drive", label: "Drive", values: { username: "me@example.com" } }]);
  });

  it("leads to the sign-in details when they are missing", async () => {
    const plugin: StoragePlugin = { id: "server", name: "Server", fields: [{ name: "password", type: "secret", label: "Password", required: true }],
      connect: async () => { throw new StorageError("unauthenticated", "Missing."); } };
    mount({ workspace: workspaceOf(plugin), mode: "open" });
    await seen("Enter sign-in details");
    named("Enter sign-in details").click();
    await seen("Password");
    expect(document.querySelector<HTMLInputElement>("input[type=password]")).not.toBeNull();
    // Nothing is stored that an empty field could keep.
    expect(document.body.textContent).not.toContain("Leave empty");
    expect((named("Test and save") as HTMLButtonElement).disabled).toBe(true);
  });
});

describe("default folder", () => {
  it("is set and removed in the picker, and is where the next task starts", async () => {
    const workspace = workspaceOf(await files());
    mount({ workspace, mode: "save", fileName: "plan" });
    await seen("archive");
    pick("archive");
    await seen("old.docx");
    named("Set as default").click();
    await seen("Remove default");
    expect(workspace.defaultPlace.value).toEqual({ connection: "one", path: "archive" });
    app?.unmount();
    document.body.innerHTML = "";
    mount({ workspace, mode: "open", start: undefined });
    await seen("old.docx");
    await vi.waitFor(() => named("Remove default").click());
    await seen("Set as default");
    expect(workspace.defaultPlace.value).toBeUndefined();
  });

  it("stays visible but unavailable until the storage opens", async () => {
    const plugin: StoragePlugin = { id: "server", name: "Server", fields: [], connect: async () => { throw new StorageError("unauthenticated", "Missing."); } };
    const workspace = workspaceOf(plugin);
    await workspace.load();
    mount({ workspace, mode: "open" });
    await seen("Set as default");
    await vi.waitFor(() => expect(document.querySelector(".storage-browser__state")).not.toBeNull());
    expect((named("Set as default") as HTMLButtonElement).disabled).toBe(true);
  });

  it("is forgotten with its connection", async () => {
    const workspace = workspaceOf(await files());
    await workspace.load();
    await workspace.setDefaultPlace?.({ connection: "one", path: "archive" });
    await workspace.remove("one");
    expect(workspace.defaultPlace.value).toBeUndefined();
  });
});

describe("StorageSave", () => {
  /**
   * @param plugin - Storage to save in.
   * @returns Confirmed selections and requests for another place.
   */
  async function mountSave(plugin: StoragePlugin): Promise<{ selections: StorageSelection[]; changes: string[] }> {
    const workspace = workspaceOf(plugin);
    await workspace.load();
    const selections: StorageSelection[] = [];
    const changes: string[] = [];
    app = createApp({ render: () => h(Save, { locale: "en", accept: [".docx"], workspace, place: { connection: "one", path: "archive" }, fileName: "old",
      onSelect: (selection: StorageSelection) => selections.push(selection), onChange: (name: string) => changes.push(name) }) });
    app.mount(document.body.appendChild(document.createElement("div")));
    await seen("Team files / archive");
    // A dialog opened before this one has taken the focus would close again at once.
    await vi.waitFor(() => expect(document.activeElement?.tagName).toBe("INPUT"));
    return { selections, changes };
  }

  it("asks before replacing a file in the default folder", async () => {
    const { selections, changes } = await mountSave(await files());
    submit();
    await seen("Replace the existing file?");
    named("Replace").click();
    expect(selections).toMatchObject([{ path: "archive/old.docx", condition: { type: "unchanged" } }]);
    named("Change").click();
    expect(changes).toEqual(["old"]);
  });

  it("leads to the full picker when access is missing", async () => {
    const plugin: StoragePlugin = { id: "server", name: "Server", fields: [], connect: async () => { throw new StorageError("unauthenticated", "Missing."); } };
    const { changes } = await mountSave(plugin);
    submit();
    await vi.waitFor(() => expect(changes).toEqual(["old"]));
  });
});
