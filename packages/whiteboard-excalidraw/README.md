# @quirekit/whiteboard-excalidraw

English | [简体中文](./README.zh-CN.md)

Connects the Excalidraw drawing interface to QuireKit data for whiteboards, including dragging, selecting and editing shapes.

[Whiteboard formats and exchange limits](https://docs.quirekit.com/en/whiteboard/save)

## Installation

```bash
npm install @quirekit/whiteboard-excalidraw
```

## Usage

Call `createExcalidrawWhiteboard()` in a browser with a mount container, the current document and update handling. Most applications can use the complete editor linked below.

## Things to know

- Import `@quirekit/whiteboard-excalidraw/workspace.css` when mounting the adapter directly. The complete editor includes these styles.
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
