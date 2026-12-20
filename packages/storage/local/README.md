# @quirekit/storage-local

English | [简体中文](./README.zh-CN.md)

Two plugins for [`@quirekit/storage`](https://www.npmjs.com/package/@quirekit/storage) that keep files on the user's device.

| Plugin | Where the files are | Available in |
| --- | --- | --- |
| `localFolderStorage()` | A folder the user picks | Browsers with the folder picker, such as Chrome and Edge on desktop |
| `browserStorage()` | The site's private storage | Current browsers |

Other programs cannot see files in the browser's private storage, and clearing the site's data deletes them.

## Installation

```bash
npm install @quirekit/storage @quirekit/storage-local
```

## Usage

```ts
import { createStorage } from "@quirekit/storage";
import { browserStorage, localFolderStorage } from "@quirekit/storage-local";

const storage = createStorage({ plugins: [localFolderStorage(), browserStorage()], secrets });
const offered = storage.plugins.filter(plugin => plugin.isAvailable?.() !== false);
```

The connection record of a folder holds the browser's folder handle. Save records in IndexedDB, because JSON cannot represent a handle. After a restart the browser may ask for permission again: connect with `interactive: true` from a click.

Versions are made of the modification time and size. Saving compares them right before the write and reports `checked`.

## License

[MIT](./LICENSE.md)
