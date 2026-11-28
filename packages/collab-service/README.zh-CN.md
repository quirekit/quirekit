# @quirekit/collab-service

[English](./README.md) | 简体中文

协同服务端的通用机制，与同步算法无关：接入控制、房间归属、日志保留、规范化 JSON、分片传输与限额、presence 租约。
`@quirekit/collab-linear` 的服务端建在它上面。

## 安装

```bash
npm install @quirekit/collab-service
```

## 使用方式

一般不需要直接使用：`@quirekit/collab-linear` 的 WebSocket 服务已经接好了这些机制。自建多节点部署或替换传输层时，按需取用：

| 导出 | 作用 |
| --- | --- |
| `AdmissionController` | 按进程限制已认证连接能占用的处理额度 |
| `RoomRegistry`、`RoomRuntime` | 管理已打开的房间及其生命周期 |
| `OwnerMonitor`、`validateOwnerClaim` 等 | 多节点部署时检查和校验房间归属，避免两个节点同时负责一个房间 |
| `FragmentAssembler`、`writeFrames` | 大消息分片发送与重组，并检查限额 |
| `canonical`、`equal` 等 | 规范化 JSON：同样的内容总是得到同样的文本 |
| `PresenceLeases`、`RosterChannel` | 在线成员与光标的租约和名单广播 |
| `MemoryReceiptStore`、`watchDurableHead` | 提交回执与持久化进度 |

```ts
import { canonical } from "@quirekit/collab-service";

const text = canonical({ b: 1, a: [2, 3] }); // 键的顺序不影响结果
```

## 使用时注意

- 本包只提供机制，不含鉴权、存储后端和部署方式，这些由宿主决定。
- 多节点部署时必须校验房间归属，否则两个节点可能同时写同一房间。

## 许可

[MIT](./LICENSE.md)；第三方声明见 [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md)。
