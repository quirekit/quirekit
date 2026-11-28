import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, it } from "vitest";
import { withFileLock, writeAtomicJson } from "./files";

const made: string[] = [];
afterEach(async () => { await Promise.all(made.splice(0).map(dir => rm(dir, { recursive: true, force: true }))); });

it("writes canonical JSON atomically and refuses a second writer while locked", async () => {
  const dir = await mkdtemp(join(tmpdir(), "collab-service-")); made.push(dir);
  const path = join(dir, "state.json");
  await withFileLock(path, async () => {
    await expect(withFileLock(path, async () => undefined)).rejects.toThrow();
    await writeAtomicJson(path, { b: 2, a: 1 });
  });
  expect(await readFile(path, "utf8")).toBe('{"a":1,"b":2}');
  expect(await readdir(dir)).toEqual(["state.json"]);
});
