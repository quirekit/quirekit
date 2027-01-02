# @quirekit/collab-linear

[English](./README.md) | 简体中文

QuireKit 多人实时协同的内核。文档编码成线性序列，客户端把本地修改发给服务端，服务端按到达顺序排定、变换并校验，
再把结果广播给所有人。冲突时可能丢弃个别改动，但文档结构始终合法；被拒绝的本地改动另存为恢复分支，不会悄悄消失。

包含：

- 客户端：`LinearClient`、`LinearSession`、WebSocket 传输、浏览器本地草稿与恢复。
- 服务端：`LinearRoom`、内存存储、协作记录推导与历史版本（`RoomVersions`）。
- `@quirekit/collab-linear/node`：基于 `ws` 的 WebSocket 服务与 PostgreSQL 存储。

## 安装

```bash
npm install @quirekit/collab-linear @quirekit/collab-rules
```

## 使用方式

服务端用和客户端相同的扩展建一个编辑器，交给 `@quirekit/collab-rules` 得到规则，再开 WebSocket 服务：

```ts
import { MemoryLinearStore, chainStart, jsonDocument, newGeneration } from "@quirekit/collab-linear";
import { LinearSocketServer } from "@quirekit/collab-linear/node";
import { createCollabRuntime } from "@quirekit/collab-rules";

const runtime = createCollabRuntime(roomEditor);
const service = new LinearSocketServer({
  path: "/collab",
  authenticate: (token) => verifyToken(token), // 返回 { id, name, writable }，或 null 拒绝
  room: () => {
    const generation = newGeneration();
    const store = new MemoryLinearStore({ generation, version: 0, hash: chainStart(generation), doc: jsonDocument(roomEditor.state.doc) });
    return { schema: roomEditor.schema, store, compat: runtime.compat, authority: runtime.authority };
  }
});
httpServer.on("upgrade", (request, socket, head) => { if (!service.handleUpgrade(request, socket, head)) socket.destroy(); });
```

客户端把编辑器接到会话上：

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

`editorHost` 负责读取编辑器状态和分发远端结果，接法见 `EditorHost` 类型。

## 使用时注意

- 编辑器和服务端必须用同一组扩展。双方的兼容清单不一致时，服务端拒绝连接。
- 鉴权由宿主实现：`authenticate` 要校验签名令牌，示例里的写法只适合开发。
- `MemoryLinearStore` 只适合开发与测试；生产环境用 PostgreSQL 存储，或自己实现 `LinearStore`。
- 各功能怎样合并并发修改，由功能包通过 `addCollabRules()` 声明，见 `@quirekit/collab-contract`。
- 第一次连上之前，编辑器里只是占位文档，连上后会整体换成房间的文档。宿主应在会话的 `status(true)` 第一次触发前保持编辑器只读；在这之前输入的内容会触发 `reset` 并另存为恢复分支。
- 用 `publishPresence()` 发送自己的光标。文档切到后台时调用 `withdrawPresence()`，其他人立刻看不到你的光标；不调用的话，要等最后一次更新过去 10 秒才消失。

## 许可

[MIT](./LICENSE.md)；第三方声明见 [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md)。
