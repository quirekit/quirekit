# @quirekit/whiteboard

English | [简体中文](./README.zh-CN.md)

Whiteboard data formats and persistence helpers. Stores a board scene and its preview for standalone editors and embedded document boards.

[Save and reopen a board](https://docs.quirekit.com/en/whiteboard/save)

## Installation

```bash
npm install @quirekit/whiteboard
```

## Usage

Also install `uuid` for this example. Keep generated IDs when saving; do not recreate them each time a document is read.

```ts
import { createWhiteboardDocument, serializeWhiteboard } from '@quirekit/whiteboard'
import { v4 as uuid } from 'uuid'

const board = createWhiteboardDocument(uuid(), 'Project ideas')
console.log(serializeWhiteboard(board))
```

## Things to know

- `whiteboardPages(scene)` reads a legacy scene as one unnamed page. Use `joinWhiteboardPages(pages)` to assemble a board and `whiteboardExtension(scene)` to choose its extension. For named and multipage boards, the root scene is the first page. `quirekitPages` stores page titles, identities and subsequent scenes. Element and file identities are scoped to one page.
- A board can contain up to 100 pages and 10,000 elements in total. The 16 MiB document limit includes every page and the inline preview. To share one page, use its independent `scene` and regenerate the preview.
- Creating an empty document does not generate a preview image. Update the scene and preview together when saving from an editor.

## Related documentation

- [Whiteboard editor](../whiteboard-editor/README.md)
- [Word conversion](../whiteboard-docx/README.md)

## License

[MIT](./LICENSE.md). Third-party notices: [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md).
