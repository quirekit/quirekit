# @quirekit/collab-rules

[English](./README.md) | 简体中文

把各功能包通过 `addCollabRules()` 声明的协同规则，装配成 `@quirekit/collab-linear` 服务端用的运行时：校验、修复、调和、
兼容清单、拒绝原因和协作记录的识别都从同一组编辑器扩展得出，服务端和编辑器不会各写一套。

## 安装

```bash
npm install @quirekit/collab-rules @quirekit/collab-linear
```

## 使用方式

在服务端用和客户端相同的扩展建一个编辑器（通常不挂载界面），交给 `createCollabRuntime()`：

```ts
import { createCollabRuntime } from "@quirekit/collab-rules";

const runtime = createCollabRuntime(roomEditor);
// runtime.authority 交给房间，runtime.compat 交给房间和客户端会话
```

| 字段 | 内容 |
| --- | --- |
| `authority` | 房间的校验、修复、调和规则与服务端运行的功能插件 |
| `compat` | 兼容清单：协议版本和每个功能的规则版本，客户端与房间必须一致 |
| `reasons` | 规则声明的全部拒绝原因代码 |
| `classify` | 把改动识别成协作记录的函数 |
| `undeclaredRoots`、`undeclaredPlugins` | 没有声明协同策略的文档属性和插件，用来检查遗漏 |

只需要规则本身时，用 `assembleCollabRules(extensions)`。

## 使用时注意

- 同一个文档属性不能声明成两种策略，装配时会直接报错。
- `undeclaredRoots` 和 `undeclaredPlugins` 不为空，说明有功能没有声明协同规则，上线前应补上。
- 规则跟着功能包走：用了哪些扩展，就装配哪些规则，本包不内置任何功能的规则。

## 许可

[MIT](./LICENSE.md)；第三方声明见 [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md)。
