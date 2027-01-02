# @quirekit/collab-linear

English | [简体中文](./README.zh-CN.md)

The kernel of QuireKit real-time collaboration. Documents are encoded as a linear sequence; clients send their local changes to the server, which orders, transforms and checks them in arrival order and broadcasts the result to everyone. A conflict may drop an individual change, but the document structure always stays valid; a rejected local change is kept as a recovery branch instead of disappearing silently.

Included:

- Client: `LinearClient`, `LinearSession`, a WebSocket transport, and local drafts and recovery in the browser.
- Server: `LinearRoom`, an in-memory store, collaboration records and document versions (`RoomVersions`).
- `@quirekit/collab-linear/node`: a WebSocket service on `ws` and a PostgreSQL store.

## Install

```bash
npm install @quirekit/collab-linear @quirekit/collab-rules
```

## Usage

On the server, create an editor with the same extensions as the clients, get its rules from `@quirekit/collab-rules`, and start the WebSocket service:

```ts
import { MemoryLinearStore, chainStart, jsonDocument, newGeneration } from "@quirekit/collab-linear";
import { LinearSocketServer } from "@quirekit/collab-linear/node";
import { createCollabRuntime } from "@quirekit/collab-rules";

const runtime = createCollabRuntime(roomEditor);
const service = new LinearSocketServer({
  path: "/collab",
  authenticate: (token) => verifyToken(token), // returns { id, name, writable }, or null to refuse
  room: () => {
    const generation = newGeneration();
    const store = new MemoryLinearStore({ generation, version: 0, hash: chainStart(generation), doc: jsonDocument(roomEditor.state.doc) });
    return { schema: roomEditor.schema, store, compat: runtime.compat, authority: runtime.authority };
  }
});
httpServer.on("upgrade", (request, socket, head) => { if (!service.handleUpgrade(request, socket, head)) socket.destroy(); });
```

On the client, connect the editor to a session:

```ts
import { LinearClient, LinearSession, webSocketTransport } from "@quirekit/collab-linear";

const client = new LinearClient(editorHost, clientId);
const session = new LinearSession(client, {
  transport: webSocketTransport(`wss://example.com/collab/${documentId}`),
  compat: runtime.compat,
  token: () => userToken,
  parse: (doc) => editor.schema.nodeFromJSON(doc),
  events: { rejected: (reason) => showNotice(reason) }
});
editor.on("transaction", ({ transaction }) => session.changed(transaction));
session.start();
```

`editorHost` reads the editor state and dispatches remote results; see the `EditorHost` type.

## Notes

- The editors and the server must use the same extensions. When their compatibility lists differ, the server refuses the connection.
- Authentication belongs to the host: `authenticate` must verify a signed token. The form in the example is for development only.
- `MemoryLinearStore` is for development and tests; in production use the PostgreSQL store or implement `LinearStore`.
- How each feature combines concurrent changes is declared by its package through `addCollabRules()`; see `@quirekit/collab-contract`.
- Until the first connection the editor holds a placeholder that is then replaced by the room's document. Keep the editor read-only until the session first reports `status(true)`; anything typed earlier triggers `reset` and is kept as a recovery branch.
- Send the caret with `publishPresence()`. When the document moves to the background, `withdrawPresence()` hides it from the others at once; without it the caret goes 10 seconds after its last update.

## License

[MIT](./LICENSE.md); third-party notices are in [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md).
