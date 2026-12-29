# @quirekit/storage-vue

[English](./README.md) | 简体中文

[`@quirekit/storage`](https://www.npmjs.com/package/@quirekit/storage) 的 Vue 对话框：选择和连接存储、浏览文件、处理保存冲突。内置中文和英文。

## 安装

```bash
npm install @quirekit/storage @quirekit/storage-vue @quirekit/storage-local @quirekit/ui @quirekit/unocss-preset vue
```

```ts
import "@quirekit/unocss-preset/quirekit.css";
import "@quirekit/storage-vue/styles.css";
```

## 使用

每个产品创建一个工作区。它读取已保存的连接，复用打开的连接，并且只在测试成功后保存新设置。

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

任务进行时挂载对话框：

```vue
<StoragePicker v-if="picking" :workspace="workspace" mode="open" :accept="['.docx']" :busy="busy" :error-text="error"
  @select="open" @close="picking = false" />
<StorageConflict v-if="conflict" :file-name="name" :current="conflict" @choose="resolve" @close="conflict = undefined" />
```

`select` 给出连接记录、路径和用户确认过的写入条件，再通过 `workspace.open(record.id)` 读写。保存报 `conflict` 时，用 `error.current` 显示 `StorageConflict`。用户选择 `overwrite` 时，用对话框显示的版本号写入，期间又有新修改会再次提示。

要让用户为新文件设默认文件夹，再提供 `records.defaultPlace: { load, save }` 保存这个选择。选择器会显示“设为默认”并从那里开始，`workspace.load()` 之后可以从 `workspace.defaultPlace` 读取。保存新文件时，用小窗代替选择器：

```vue
<StorageSave v-if="naming && workspace.defaultPlace.value" :workspace="workspace" :place="workspace.defaultPlace.value" file-name="报告" :accept="['.docx']"
  @select="save" @change="name => openPicker(name)" @close="naming = false" />
```

`change` 表示要带着已填的名称打开完整选择器；存储需要重新授权时也会触发。

要在用户连接前作说明，例如服务器如何处理文件，给 `StoragePicker` 传入 `connectNotices`，以插件标识为键：

```ts
const connectNotices = {
  nutstore: { text: "文件经我们的服务器转发，不留存。", link: { label: "隐私政策", url: "/privacy" } }
};
```

`storageErrorMessage(error, locale)` 返回任一存储错误的说明文字。

## 许可

[MIT](./LICENSE.md)
