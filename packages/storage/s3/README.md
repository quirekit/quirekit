# @quirekit/storage-s3

English | [简体中文](./README.zh-CN.md)

Plugin for S3-compatible object storage, built on [`@quirekit/storage`](https://www.npmjs.com/package/@quirekit/storage). It opens one bucket, or one folder in it, and saves without replacing changes made elsewhere.

## Installation

```bash
npm install @quirekit/storage @quirekit/storage-s3
```

## Usage

```ts
import { createStorage } from "@quirekit/storage";
import { s3Storage } from "@quirekit/storage-s3";

const storage = createStorage({ plugins: [s3Storage()], secrets });
const record = await storage.test({
  id: "bucket", plugin: "s3", label: "Documents",
  values: { endpoint: "https://s3.us-east-1.amazonaws.com", region: "us-east-1", bucket: "my-documents", accessKeyId }
});
```

The secrets are `secretAccessKey` and, for temporary keys, `sessionToken`. Set `addressing` to `"host"` when the service expects the bucket name before the address. `storage.test()` checks on a temporary file whether the service honours conditional writes.

Files are uploaded in a single request. Moving copies the object and then deletes the original, so a failure in between can leave both.

## Access from web pages

The bucket's cross-origin rules must allow the page's origin, the methods `GET, HEAD, PUT, DELETE` and all request headers, and expose `ETag`. A key used in a page is visible to the person using that page: give it access to this bucket only, or hand out temporary keys.

## License

[MIT](./LICENSE.md)
