# @quirekit/storage

English | [简体中文](./README.zh-CN.md)

One interface for opening and saving files in any storage. Products talk to a connection; each kind of storage is a plugin. Every write states what it expects to find, so a file changed elsewhere is never replaced silently.

## Installation

```bash
npm install @quirekit/storage @quirekit/storage-webdav
```

## Usage

```ts
import { createMemorySecretStore, createStorage, writeStorageFile } from "@quirekit/storage";
import { webdavStorage } from "@quirekit/storage-webdav";

const secrets = createMemorySecretStore();
await secrets.set("work", "password", password);

const storage = createStorage({ plugins: [webdavStorage()], secrets });
const record = await storage.test({
  id: "work", plugin: "webdav", label: "Work",
  values: { url: "https://example.com/dav/", authentication: "password", username: "me" }
});

const connection = await storage.connect(record);
const file = await connection.read("reports/quote.docx");
const bytes = await file.bytes();

// Writes only while the file is still the version that was read.
await writeStorageFile(connection, "reports/quote.docx", changed, {
  condition: { type: "unchanged", version: file.entry.version }
});
```

Keep the record that `test()` returns. It contains what the storage demonstrated and no secrets. Secrets stay in the store the host provides; the memory store forgets them when the page closes.

## Write conditions

| Condition | Meaning | When it does not hold |
| --- | --- | --- |
| `absent` | Nothing exists at the path | `already-exists` |
| `unchanged` | The file is still the given version | `conflict`, with the stored file in `error.current` |
| `overwrite` | Replace whatever is there, after the user chose so | |

`capabilities.conditionalWrite` tells how firm the promise is. With `atomic` the storage decides in the same step as the write. With `checked` the plugin looks right before writing, so a change made at that very moment can still be lost. With `none` the storage has no versions and `unchanged` is refused.

All operations fail with `StorageError`. Choose the message by `error.code`. When `outcomeUnknown` is true the write may have arrived; `writeStorageFile()` reads the file back to find out.

## Writing a plugin

Implement `StoragePlugin` and run the shared cases from `@quirekit/storage/testing` against it. `@quirekit/storage/http` has the request, error and probe helpers that HTTP plugins share. `memoryStorage()` is a complete storage for tests.

## License

[MIT](./LICENSE.md)
