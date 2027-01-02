# Collaborator cursors and text selections

English | [简体中文](./README.zh-CN.md)

`@quirekit/collaboration-presence` displays other participants' cursors, names and text selections. It works with Steps, Yjs or another synchronization provider after that provider maps remote positions into the current ProseMirror document. It has no dependency on a collaboration algorithm, Classic, Word, networking or persistence, and does not modify the document, local selection or undo history.

## Mounting

The application supplies the mounted `editor.view` and the scrolling `documentViewport` element. The provider supplies authenticated participants and positions valid for the current document.

```ts
import { mountPresenceLayer } from '@quirekit/collaboration-presence'

const layer = mountPresenceLayer({
  view: editor.view,
  viewport: documentViewport,
  label: peer => peer.name,
  // Optional: the element that holds the layer; the viewport's parent by default.
  container: documentArea,
})

// The provider verifies identity, tracks active peers, maps positions and excludes this connection.
layer.update({
  document: editor.state.doc,
  participants: [{
    id: 'connection-b', userId: 'bob', name: 'Bob', color: '#2879c8',
    activity: 'editing', selection: { anchor: 4, head: 9 },
  }],
})

// On remount, destroy the old layer before binding the new view and viewport.
layer.destroy()
```

## Position and rendering rules

The snapshot's `document` must be the exact immutable document object used for the positions. Stale, deleted, unlaid-out or invisible positions are not drawn. A cursor and name appear at the selection head; text ranges use translucent highlights for individual lines.

Ranges use optional `view.getTextRangeRects(range, sourceDocument)`. They do not borrow the local selection or open its formatting menu. Without matching geometry, no guessed bounding box is drawn. `PresenceView` is a small interface: Core views can provide caret geometry, and mounted views or application adapters can provide line ranges. Disjoint cell/block selections and repeated story occurrences do not yet have full range support.

The application localizes labels. Labels use `textContent`, not participant HTML. The DOM layer is transparent to input and clips each segment to the viewport in client CSS coordinates. Scrolling, zoom and geometry updates share one animation frame: read positions first, then update styles. Work is measured by participants, retained ranges and visible rectangles. `destroy()` releases listeners, observers, queued frames and DOM nodes.

When a mounted view provides `onGeometryUpdate`, the layer waits for geometry matching Core's new document before measuring new positions. Until then, it keeps the display associated with the previous visible content rather than querying old geometry. Position/activity changes reuse nodes for the same connection ID; explicit null or withdrawal removes them. The provider still owns heartbeat version mapping and participant expiry; keeping old pixels cannot replace that work.

The Steps adapter maps confirmed versions plus local pending operations. A Yjs adapter maps CRDT-relative positions. Each can integrate independently without importing the other's protocol or server.

## Verification

```bash
pnpm --filter @quirekit/collaboration-presence test
pnpm --filter @quirekit/collaboration-presence typecheck
pnpm --filter @quirekit/collaboration-presence build
```

Browser integrations must also check their view's range geometry, scrolling, zoom and cursor continuity.

## License

[MIT](./LICENSE.md)
