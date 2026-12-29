# @quirekit/whiteboard-editor

English | [简体中文](./README.zh-CN.md)

QuireKit Whiteboard uses its own Canvas 2D drawing engine and runs standalone or in an embedded document dialog. Vue and React share the same scene model, interactions, renderer and image export.

[Whiteboard guide](https://docs.quirekit.com/en/whiteboard) · [Vue and React](https://docs.quirekit.com/en/whiteboard/components) · [Saving](https://docs.quirekit.com/en/whiteboard/save) · [Plugin catalog](https://docs.quirekit.com/en/whiteboard/plugins) · [Develop a plugin](https://docs.quirekit.com/en/whiteboard/extensions)

## Installation

```bash
npm install @quirekit/whiteboard @quirekit/whiteboard-editor @quirekit/unocss-preset
```

## Usage

Import `@quirekit/unocss-preset/quirekit.css` and `@quirekit/whiteboard-editor/styles.css`.

Open an editing dialog with `openWhiteboardDialog()`, supply the current data and save the accepted result in your application. Import the Vue component `WhiteboardEditor` from `@quirekit/whiteboard-editor/vue`.

Mount a standalone workspace with `createWhiteboardWorkspace({ container, document })`. Use `setTool("note")` on the returned instance for sticky notes, `snapshot()` for a matching scene and PNG, and `destroy()` to unmount.

Draw with the pen, hold Space and drag to pan, or use a trackpad to pan with two fingers and pinch to zoom. Double-click a note or shape to edit its text. Draw an arrow between shapes to keep them connected as they move. Press `?` for shortcuts.

## What comes with StarterKit

All 14 brushes, page management and both erasers are available under MIT. The editor and static renderer use all brushes when you omit `extensions`. For a smaller palette, pass `[StarterKit]` to keep the five basic brushes.

For comments, voting, collaboration and conversion, pass the same preset to your JavaScript, Vue or React workspace. Cross-device collaboration requires a transport connected to your server.

```ts
import { whiteboardExtensions } from "@quirekit/whiteboard-editor/extensions";

const options = { extensions: whiteboardExtensions };
```

A board keeps the original samples, masks, pages and discussion records when a plugin is missing. The reader uses saved nib contours when available and simplifies textures. Reopening the board with the brush installed restores the full rendering.

## Things to know

- Scroll through the bottom strip to switch pages. Select the page count to search titles or text. Page options let you rename, duplicate, reorder, delete or export a page. Press K to point with the laser. Press E and drag to preview erasures. Release to remove the faded objects or press Esc to cancel.
- An untitled single page downloads as `.excalidraw`. Named and multipage boards download as `.qboard`. Saving or sharing an editable board includes every page. Embedded documents show the first page. Export PNG or a single page to share only the visible page.
- Pass `ai` to the standalone Vue or React `WhiteboardEditor` to enable the assistant. Install `@quirekit/ai-runtime` and `@quirekit/ai-chat` and import `@quirekit/ai-chat/styles.css`. Connect a model in the panel to describe shapes and connections.
- Import and export .excalidraw v2 scenes supported by the whiteboard model. Keep the original board. Other editors may ignore pixel erasures or drop comments on save. Hand-drawn textures, fonts, complex connectors and image crops may appear different. Install `@quirekit/whiteboard-excalidraw` only if you want the Excalidraw editing interface.

- Drag built-in or saved items from the library to place them on the canvas. On touchscreens, press and hold to drag or swipe vertically to browse. Click or use the keyboard to insert at the center of the view. Search for “tape” to find taped notes and a separate strip of tape.
- Personal items are shared by boards on this site in this browser. Import and export `.excalidrawlib` files without images or web pages. Imports are limited to 4 MiB per file. Keep up to 200 items with at most 500 shapes each.
- Choose Embed website on the toolbar to save an HTTP(S) address. Click the center of a card, then Load website to request an HTTPS preview. Read-only views and exported previews stay static. Some sites block embedding.
- Pass exact origins in `embedOrigins`, for example `["https://docs.example.org"]`. Omitting it lets users load any HTTPS origin on demand. Pass `[]` for static cards. Editable files keep full URLs, so avoid credentials and access tokens. Older readers need an update to open boards with website cards.
- Replace document content after the user accepts the edit; keep the original on cancel. Your app supplies persistence and media uploads.

## Related documentation

- [Data formats and operations](../whiteboard/README.md)

## License

[MIT](./LICENSE.md). Third-party notices: [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md).
