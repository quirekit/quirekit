# @quirekit/storage-local

[English](./README.md) | 简体中文

[`@quirekit/storage`](https://www.npmjs.com/package/@quirekit/storage) 的两个插件，把文件保存在用户的设备上。

| 插件 | 文件位置 | 可用环境 |
| --- | --- | --- |
| `localFolderStorage()` | 用户选择的文件夹 | 支持选择文件夹的浏览器，如桌面版 Chrome 和 Edge |
| `browserStorage()` | 网站的私有存储 | 现行浏览器 |

其他程序看不到浏览器私有存储里的文件；清除网站数据时会一起删除。

## 安装

```bash
npm install @quirekit/storage @quirekit/storage-local
```

## 使用

```ts
import { createStorage } from "@quirekit/storage";
import { browserStorage, localFolderStorage } from "@quirekit/storage-local";

const storage = createStorage({ plugins: [localFolderStorage(), browserStorage()], secrets });
const offered = storage.plugins.filter(plugin => plugin.isAvailable?.() !== false);
```

文件夹的连接记录包含浏览器的文件夹句柄，JSON 无法表示，请用 IndexedDB 保存。浏览器重启后可能需要再次授权：在点击事件中以 `interactive: true` 连接。

版本号由修改时间和大小组成。保存前一刻会再次比较，保证程度为 `checked`。

## 许可

[MIT](./LICENSE.md)
