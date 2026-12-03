# @quirekit/workbook-collaboration

工作簿的服务器权威协同。房间通过工作簿原生命令生成可回放的实际补丁，按作者处理条件撤销、重做和幂等请求。

- 根入口提供 `openWorkbookRoom`、`connectWorkbookRoom`、`createWorkbookSocketTransport`。客户端的 `workbook` 使用标准 `WorkbookSession`，可给表格宿主及 AI SDK 使用。
- 用 `client.select` 发布当前矩形，通过 `client.subscribeSelections` 绘制同一布局修订上的其他成员选区。`client.state().activity` 为真时，可用 `client.activity` 分页取得本工作簿或指定单元格的已确认记录。
- `/node` 提供 `WorkbookSocketServer` 和 Node 内置 SQLite 的 `openSqliteWorkbookRoomStore`。宿主负责将 HTTP Upgrade 交给网关、校验 Origin 和认证当前账号。
- 服务器与客户端应为同一工作簿配置相同的计算器、保留布局和命令版本。SQLite 使用宿主指定的持久路径，打开已有房间需先通过存储取得权威 term。存储同时提交补丁和回执。

```ts
import { connectWorkbookRoom, createWorkbookSocketTransport } from "@quirekit/workbook-collaboration";

const client = await connectWorkbookRoom(createWorkbookSocketTransport({
  url: endpoint,
  room: roomId,
  credential: roomCredential
}), { workbook: { calculation } });

const workbook = client.workbook;
// 通过 workbook.prepare / workbook.commit 提交，或订阅已确认工作簿的修订。
await workbook.close();
```

房间当前以完整工作簿为读取权限边界，可复核具体写入区间。新连接从基线和增量追齐，使用原操作身份和参数可以查回已持久的结果。目录、引用和跨作者数据有冲突时，重新读取并生成预览。

部署与验收范围见[工作簿协同、权限与持久化](../../docs/changes/ai-workbook-editor/tracks/collaboration.zh-CN.md)。许可见 [MIT](./LICENSE.md)。
