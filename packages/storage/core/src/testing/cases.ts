import { createText, encodeText, expectEqual, expectFailure, listAll, readText } from "./assert.js";
import type { StorageContractCase } from "./types.js";

/** Names that break storages which forget to encode or decode. */
const difficultNames = ["合同 报价.docx", "100%.txt", "a#b?c.txt", "a+b&c=d.txt", "it's (1)!.txt", "%41.txt", "é.txt"];

const files: readonly StorageContractCase[] = [
  { name: "round-trips content, size and version", run: async ({ connection }) => {
    const written = await createText(connection, "note.txt", "你好");
    const file = await connection.read("note.txt");
    const seen: [number, number | undefined][] = [];
    expectEqual(new TextDecoder().decode(await file.bytes()), "你好", "content");
    expectEqual([file.entry.path, file.entry.name, file.entry.kind, file.entry.size], ["note.txt", "note.txt", "file", 6], "entry");
    expectEqual((await connection.stat("note.txt")).path, written.path, "stat path");
    await (await connection.read("note.txt", { onProgress: (loaded, total) => seen.push([loaded, total]) })).bytes();
    expectEqual(seen.at(-1)?.[0], 6, "progress");
  } },
  { name: "round-trips blobs and empty files", run: async ({ connection }) => {
    await connection.write("blob.bin", new Blob([new Uint8Array([0, 255, 13, 10])]), { condition: { type: "absent" } });
    expectEqual([...await (await connection.read("blob.bin")).bytes()], [0, 255, 13, 10], "bytes");
    await createText(connection, "empty.txt", "");
    expectEqual(await readText(connection, "empty.txt"), "", "empty content");
  } },
  { name: "keeps difficult names intact", run: async ({ connection }) => {
    for (const name of difficultNames) await createText(connection, `目录 %+#/${name}`, name);
    expectEqual((await listAll(connection, "目录 %+#")).map(entry => entry.name).sort(), [...difficultNames].sort(), "names");
    for (const name of difficultNames) expectEqual(await readText(connection, `目录 %+#/${name}`), name, name);
  } },
  { name: "reports missing files", run: async ({ connection }) => {
    await expectFailure(connection.stat("missing.txt"), "not-found");
    await expectFailure(connection.read("missing/file.txt"), "not-found");
    await expectFailure(connection.list("missing"), "not-found");
    await expectFailure(connection.remove("missing.txt"), "not-found");
  } },
  { name: "rejects unsafe paths", run: async ({ connection }) => {
    for (const path of ["../x", "a//b", "/a", "a/", "a/./b", "a\\b", "a\0b"]) await expectFailure(connection.stat(path), "invalid-path");
    await expectFailure(connection.remove("", { recursive: true }), "invalid-path");
  } },
  { name: "stops when cancelled", run: async ({ connection }) => {
    await createText(connection, "a.txt", "one");
    const signal = AbortSignal.abort();
    await expectFailure(connection.read("a.txt", { signal }), "aborted");
    await expectFailure(connection.write("a.txt", encodeText("two"), { condition: { type: "overwrite" }, signal }), "aborted");
    expectEqual(await readText(connection, "a.txt"), "one", "content after cancellation");
  } }
];

const directories: readonly StorageContractCase[] = [
  { name: "lists only direct children", run: async ({ connection }) => {
    await createText(connection, "a/one.txt", "1");
    await createText(connection, "a/b/two.txt", "2");
    await createText(connection, "top.txt", "3");
    const describe = async (path: string): Promise<string[]> => (await listAll(connection, path)).map(entry => `${entry.kind}:${entry.path}`);
    expectEqual(await describe(""), ["directory:a", "file:top.txt"], "root");
    expectEqual(await describe("a"), ["directory:a/b", "file:a/one.txt"], "directory");
    expectEqual((await connection.stat("a")).kind, "directory", "stat directory");
    expectEqual((await connection.stat("")).kind, "directory", "stat root");
  } },
  { name: "creates directories with parents", run: async ({ connection }) => {
    await connection.createDirectory("x/y");
    await connection.createDirectory("x/y");
    expectEqual((await listAll(connection, "x")).map(entry => entry.path), ["x/y"], "parents");
    expectEqual(await listAll(connection, "x/y"), [], "empty directory");
    await createText(connection, "file", "1");
    await expectFailure(connection.createDirectory("file"), "already-exists");
  } },
  { name: "deletes directories only when asked to include content", run: async ({ connection }) => {
    await createText(connection, "a/b/file.txt", "1");
    await createText(connection, "ab.txt", "similar name");
    await expectFailure(connection.remove("a"), "not-empty");
    expectEqual(await readText(connection, "a/b/file.txt"), "1", "content kept");
    await connection.remove("a", { recursive: true });
    await expectFailure(connection.stat("a"), "not-found");
    expectEqual(await readText(connection, "ab.txt"), "similar name", "neighbour");
    await connection.createDirectory("empty");
    await connection.remove("empty");
    await expectFailure(connection.stat("empty"), "not-found");
  } },
  { name: "moves files and directories without replacing", run: async ({ connection }) => {
    await createText(connection, "a.txt", "a");
    await createText(connection, "b.txt", "b");
    await expectFailure(connection.move("a.txt", "b.txt"), "already-exists");
    expectEqual([await readText(connection, "a.txt"), await readText(connection, "b.txt")], ["a", "b"], "both kept");
    await connection.move("a.txt", "new/合同 1.txt");
    expectEqual(await readText(connection, "new/合同 1.txt"), "a", "moved file");
    await expectFailure(connection.stat("a.txt"), "not-found");
    await createText(connection, "new/deep/c.txt", "c");
    await connection.move("new", "renamed");
    expectEqual(await readText(connection, "renamed/deep/c.txt"), "c", "moved directory");
    await expectFailure(connection.stat("new"), "not-found");
    await expectFailure(connection.move("missing.txt", "other.txt"), "not-found");
    await expectFailure(connection.move("renamed", "renamed/inside"), "invalid-path");
  } }
];

const conflicts: readonly StorageContractCase[] = [
  { name: "never replaces an existing file when creating", run: async ({ connection }) => {
    await createText(connection, "a.txt", "first");
    await expectFailure(createText(connection, "a.txt", "second"), "already-exists");
    expectEqual(await readText(connection, "a.txt"), "first", "content");
  } },
  { name: "saves repeatedly without false conflicts", run: async ({ connection }) => {
    let version = (await createText(connection, "a.txt", "0")).version;
    for (const text of ["1", "2", "3"]) {
      version = (await connection.write("a.txt", encodeText(text), { condition: { type: "unchanged", version } })).entry.version;
    }
    const read = await connection.read("a.txt");
    expectEqual(new TextDecoder().decode(await read.bytes()), "3", "content");
    await connection.write("a.txt", encodeText("4"), { condition: { type: "unchanged", version: read.entry.version } });
  } },
  { name: "reports a change made elsewhere and keeps it", run: async fixture => {
    const { connection } = fixture;
    const { version } = await createText(connection, "a.txt", "mine");
    await fixture.changeElsewhere("a.txt", "theirs, longer");
    const error = await expectFailure(connection.write("a.txt", encodeText("mine again"), { condition: { type: "unchanged", version } }), "conflict");
    expectEqual(await readText(connection, "a.txt"), "theirs, longer", "remote content");
    // Overwriting on purpose still protects against a third change.
    await connection.write("a.txt", encodeText("chosen"), { condition: { type: "unchanged", version: error.current?.version } });
    expectEqual(await readText(connection, "a.txt"), "chosen", "confirmed overwrite");
  } },
  { name: "reports a deletion made elsewhere", run: async fixture => {
    const { version } = await createText(fixture.connection, "dir/a.txt", "mine");
    await fixture.removeElsewhere("dir/a.txt");
    const write = fixture.connection.write("dir/a.txt", encodeText("again"), { condition: { type: "unchanged", version } });
    expectEqual((await expectFailure(write, "conflict")).current, null, "current entry");
    await expectFailure(fixture.connection.stat("dir/a.txt"), "not-found");
  } },
  { name: "treats an unknown version as a conflict", run: async ({ connection }) => {
    await createText(connection, "a.txt", "one");
    await expectFailure(connection.write("a.txt", encodeText("two"), { condition: { type: "unchanged", version: undefined } }), "conflict");
  } },
  { name: "overwrites when told to", run: async fixture => {
    await createText(fixture.connection, "a.txt", "one");
    await fixture.changeElsewhere("a.txt", "theirs");
    const result = await fixture.connection.write("a.txt", encodeText("two"), { condition: { type: "overwrite" } });
    expectEqual([result.guarantee, await readText(fixture.connection, "a.txt")], ["none", "two"], "overwrite");
  } },
  { name: "lets only one of two simultaneous writes win where writes are atomic", run: async ({ connection }) => {
    const { version } = await createText(connection, "a.txt", "base");
    if (connection.capabilities.conditionalWrite !== "atomic") return;
    const results = await Promise.allSettled(["left", "right"].map(text =>
      connection.write("a.txt", encodeText(text), { condition: { type: "unchanged", version } })));
    expectEqual(results.filter(result => result.status === "fulfilled").length, 1, "winners");
  } }
];

/** Behaviour required from every storage that provides versions. */
export const storageContractCases: readonly StorageContractCase[] = [...files, ...directories, ...conflicts];
