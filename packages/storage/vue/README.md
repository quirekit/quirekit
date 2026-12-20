# @quirekit/storage-vue

English | [简体中文](./README.zh-CN.md)

Vue dialogs for [`@quirekit/storage`](https://www.npmjs.com/package/@quirekit/storage): choosing and connecting a storage, browsing its files, and resolving a conflict while saving. English and Chinese are included.

## Installation

```bash
npm install @quirekit/storage @quirekit/storage-vue @quirekit/storage-local @quirekit/ui @quirekit/unocss-preset vue
```

```ts
import "@quirekit/unocss-preset/quirekit.css";
import "@quirekit/storage-vue/styles.css";
```

## Usage

Create one workspace per product. It loads the saved connections, reuses open ones and stores new settings only after a successful test.

```ts
import { createMemorySecretStore } from "@quirekit/storage";
import { browserStorage, localFolderStorage } from "@quirekit/storage-local";
import { createStorageWorkspace } from "@quirekit/storage-vue";

export const workspace = createStorageWorkspace({
  plugins: [localFolderStorage(), browserStorage()],
  secrets: createMemorySecretStore(),
  records: { load: loadRecords, save: saveRecords }
});
```

Mount a dialog while its task runs:

```vue
<StoragePicker v-if="picking" :workspace="workspace" mode="open" :accept="['.docx']" :busy="busy" :error-text="error"
  @select="open" @close="picking = false" />
<StorageConflict v-if="conflict" :file-name="name" :current="conflict" @choose="resolve" @close="conflict = undefined" />
```

`select` supplies the connection record, the path and the write condition the user confirmed. Read or write through `workspace.open(record.id)`. When a save fails with `conflict`, show `StorageConflict` with `error.current`. For `overwrite`, write with the version the dialog showed, so a further change is reported again.

`storageErrorMessage(error, locale)` returns a sentence for any storage error.

## License

[MIT](./LICENSE.md)
