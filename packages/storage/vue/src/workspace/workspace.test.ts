import { describe, expect, it, vi } from "vitest";
import { StorageError, createMemorySecretStore } from "@quirekit/storage";
import type { StorageConnectionRecord, StoragePlugin, StorageSecretStore } from "@quirekit/storage";
import { memoryStorage } from "@quirekit/storage/testing";
import { createStorageWorkspace } from "./create.js";
import type { StorageWorkspace } from "./types.js";

/** Workspace with observable host storage. */
interface Fixture {
  /** Workspace under test. */
  readonly workspace: StorageWorkspace;
  /** @returns Connections last saved by the workspace. */
  saved(): readonly StorageConnectionRecord[];
  /** Host-owned secrets. */
  readonly secrets: StorageSecretStore;
  /** Times the storage was opened. */
  readonly connect: ReturnType<typeof vi.fn>;
}

/** @returns Workspace whose only storage accepts the password "right". */
function fixture(): Fixture {
  const memory = memoryStorage();
  const connect = vi.fn(async (request: Parameters<StoragePlugin["connect"]>[0]) => {
    if (await request.secret("password") !== "right") throw new StorageError("unauthenticated", "Wrong password.");
    return { ...await memory.connect(request) };
  });
  const plugin: StoragePlugin = { id: "server", name: "Server", connect, fields: [
    { name: "url", label: "URL", type: "url", required: true }, { name: "password", label: "Password", type: "secret", required: true }
  ] };
  let saved: readonly StorageConnectionRecord[] = [];
  const secrets = createMemorySecretStore();
  return { secrets, connect, saved: () => saved, workspace: createStorageWorkspace({ plugins: [plugin], secrets,
    records: { load: async () => saved, save: async next => { saved = next; } } }) };
}

const draft = { plugin: "server", label: "Work", values: { url: "https://files.test" }, secrets: { password: "right" } };

describe("storage workspace", () => {
  it("stores a tested connection without its secrets", async () => {
    const { workspace, saved, secrets } = fixture();
    const record = await workspace.save(draft);
    expect(saved()).toEqual([record]);
    expect(JSON.stringify(record)).not.toContain("right");
    expect(record.verified).toBeDefined();
    expect(await secrets.get(record.id, "password")).toBe("right");
  });

  it("keeps the working connection when changed settings fail the test", async () => {
    const { workspace, saved, secrets } = fixture();
    const record = await workspace.save(draft);
    await expect(workspace.save({ ...draft, id: record.id, label: "Changed", secrets: { password: "wrong" } })).rejects.toMatchObject({ code: "unauthenticated" });
    expect(saved()).toEqual([record]);
    expect(await secrets.get(record.id, "password")).toBe("right");
  });

  it("keeps tokens the storage obtained itself while testing and when saved again", async () => {
    const memory = memoryStorage();
    const plugin: StoragePlugin = { id: "drive", name: "Drive", fields: [], storedSecrets: ["token"], connect: async request => {
      if (await request.secret("token") === undefined) await request.storeSecret("token", "granted");
      return memory.connect(request);
    } };
    let saved: readonly StorageConnectionRecord[] = [];
    const secrets = createMemorySecretStore();
    const workspace = createStorageWorkspace({ plugins: [plugin], secrets, records: { load: async () => saved, save: async next => { saved = next; } } });
    const record = await workspace.save({ plugin: "drive", label: "Drive", values: {}, secrets: {} });
    expect(await secrets.get(record.id, "token")).toBe("granted");
    await secrets.set(record.id, "token", "renewed");
    await workspace.save({ plugin: "drive", id: record.id, label: "Renamed", values: {}, secrets: {} });
    expect(await secrets.get(record.id, "token")).toBe("renewed");
  });

  it("keeps a stored secret the user did not enter again", async () => {
    const { workspace, secrets } = fixture();
    const record = await workspace.save(draft);
    const changed = await workspace.save({ ...draft, id: record.id, label: "Renamed", secrets: {} });
    expect(changed).toMatchObject({ id: record.id, label: "Renamed" });
    expect(await secrets.get(record.id, "password")).toBe("right");
  });

  it("reuses an open connection until its settings change", async () => {
    const { workspace, connect } = fixture();
    const record = await workspace.save(draft);
    connect.mockClear();
    const first = await workspace.open(record.id);
    expect(await workspace.open(record.id)).toBe(first);
    expect(connect).toHaveBeenCalledOnce();
    await workspace.save({ ...draft, id: record.id });
    expect(await workspace.open(record.id)).not.toBe(first);
  });

  it("forgets a removed connection and its secrets", async () => {
    const { workspace, saved, secrets } = fixture();
    const record = await workspace.save(draft);
    await workspace.remove(record.id);
    expect(saved()).toEqual([]);
    expect(await secrets.get(record.id, "password")).toBeUndefined();
    await expect(workspace.open(record.id)).rejects.toMatchObject({ code: "invalid-config" });
  });
});
