# @quirekit/whiteboard-excalidraw

English | [简体中文](./README.zh-CN.md)

Optional adapter for editing QuireKit boards in the Excalidraw interface. QuireKit Whiteboard uses its own drawing engine by default and can import supported `.excalidraw` v2 files without this package.

[Whiteboard formats and exchange limits](https://docs.quirekit.com/en/whiteboard/save)

## Installation

```bash
npm install @quirekit/whiteboard @quirekit/whiteboard-excalidraw
```

## Usage

Give an empty container a height, for example `<div id="board" style="height:480px"></div>`. Mount the editor in the browser and call `editor.destroy()` on unmount.

```js
import { createWhiteboardDocument } from "@quirekit/whiteboard";
import { createExcalidrawWhiteboard } from "@quirekit/whiteboard-excalidraw";
import "@quirekit/whiteboard-excalidraw/workspace.css";

const editor = await createExcalidrawWhiteboard({
  container: document.getElementById("board"),
  document: createWhiteboardDocument("notes", "Notes"),
});
```

## Things to know

- This adapter opens single-page boards. For multiple pages, use [QuireKit Whiteboard](https://docs.quirekit.com/en/whiteboard/). Pass `readOnly: true` for a read-only view.
- Search built-in shapes and save selections in the library. Personal items are shared by boards on this site in this browser. Import and export `.excalidrawlib` files without images or web pages. Imports are limited to 4 MiB per file. Keep up to 200 items with at most 500 shapes each.
- Choose Web Embed under More tools to save an HTTP(S) address. Click the center of a card, then Load website to request an HTTPS preview. Read-only views and exported previews stay static. Some sites block embedding.
- Pass exact origins in `embedOrigins`, for example `["https://docs.example.org"]`. Omitting it lets users load any HTTPS origin on demand. Pass `[]` for static cards. Editable files keep full URLs, so avoid credentials and access tokens. Older readers need an update to open boards with website cards.
- Read QuireKit data through the adapter when saving; do not persist the drawing library’s temporary runtime state as the document.
- Release the instance and its listeners when unmounting.

## Related documentation

- [Data tools](../whiteboard/README.md)
- [Complete editor](../whiteboard-editor/README.md)

## License

[MIT](./LICENSE.md). Third-party notices: [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md).
