# @quirekit/collab-contract

[English](./README.md) | 简体中文

功能包声明协同规则用的类型契约：在扩展里实现 `addCollabRules()`，说明并发修改怎样合并，哪些改动由服务端拒绝或修复。只有类型，没有运行时代码。

## 安装

```bash
npm install @quirekit/collab-contract
```

## 使用方式

引入本包后，`@quirekit/core` 的扩展、节点和标记配置都多出 `addCollabRules()`。它返回一组规则，每条规则用 `kind` 区分。

```ts
import type {} from "@quirekit/collab-contract";
import { Extension } from "@quirekit/core";

export const Settings = Extension.create({
  name: "settings",
  addCollabRules() {
    return [
      { kind: "version", version: "1" },
      { kind: "root", attribute: "settings", strategy: "merge" }
    ];
  }
});
```

| `kind` | 声明的内容 |
| --- | --- |
| `version` | 本功能规则的版本，规则或服务端插件的行为变了就要改 |
| `root` | 文档属性的并发写入策略：`merge` 按字段合并，`checked` 拒绝没看到并发写入的改动 |
| `keyed` | 文档属性里按 id 合并的数组 |
| `checked` | 白板这类整块对象，按版本号整体写入，基于旧版本的写入被拒绝 |
| `node` | 某种节点的校验，以及可选的修复 |
| `diagnostics` | 文档扫描：改动不能带来新的问题，已有的问题不追究 |
| `validator` / `repairer` | 整篇文档的校验和修复，校验可以读取已认证的操作者 |
| `reconciler` | 并发改动的调和，例如两个人取了同一个新标识 |
| `record` | 把本功能的改动识别成协作记录 |
| `server-plugin` | 本功能的编辑器插件在服务端的角色：`normalize`、`guard` 或只在客户端运行的 `client` |

## 使用时注意

- 没有声明策略的文档属性按 `checked` 处理；同一个属性不能声明成两种策略。
- 在服务端运行的规范化插件必须幂等，守卫插件只看文档状态。权限判断通过带操作者的 `validator` 进入服务端。
- 本包只描述规则。规则由协同运行时收集并装配，编辑器和服务端要用同一组扩展。

## 许可

[MIT](./LICENSE.md)；第三方声明见 [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md)。
