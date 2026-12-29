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

To let users choose a default folder for new files, also store it with `records.defaultPlace: { load, save }`. The picker then offers "Set as default" and starts there, and `workspace.defaultPlace` holds the choice after `workspace.load()`. For a new file, show the small dialog instead of the picker:

```vue
<StorageSave v-if="naming && workspace.defaultPlace.value" :workspace="workspace" :place="workspace.defaultPlace.value" file-name="Report" :accept="['.docx']"
  @select="save" @change="name => openPicker(name)" @close="naming = false" />
```

`change` asks for the full picker with the name entered so far. It also fires when the storage needs access again.

To tell users something before they connect, such as how your server handles their files, pass `connectNotices` to `StoragePicker`, keyed by plugin identifier:

```ts
const connectNotices = {
  nutstore: { text: "Files pass through our server and are not kept.", link: { label: "Privacy policy", url: "/privacy" } }
};
```

`storageErrorMessage(error, locale)` returns a sentence for any storage error.

## License

[MIT](./LICENSE.md)
