# @quirekit/ai-chat

[English](./README.md) | 简体中文

带会话状态的 AI 聊天界面。管理消息、模型选择、执行过程和编辑确认，可以接到不同文档编辑器。

## 安装

```bash
npm install @quirekit/ai-chat
```

使用本包还需要：`vue` (^3.5.0)。

## 使用方式

先用 `createAiChatController()` 创建会话，再用 `mountAiChatWorkspace()` 挂载界面。提供 responder 处理模型请求；会话和界面的生命周期分别由创建方管理。

生成中调用 `controller.enqueue()` 可将当前草稿排到下一轮。成功入队时记录当时的文档选区、模型和写入权限。
从 `getSnapshot().queued` 读取待发送列表，用 `withdrawQueued(id)` 取回原文。当前轮成功后自动按顺序发送。
停止或失败时队列暂停，调用 `resumeQueue()` 继续。新建对话或销毁控制器会释放待发送的请求。

挂载时传 `layouts` 与 `onLayoutChange` 可开放宽屏与整页布局：工作区只排自己的内部（宽屏与整页时左侧常驻对话列表），
面板放多大、文档放到哪里由宿主决定，重排后用 `update({ layout })` 告知。输入框可添加图片与文本文件，
图片只交给 `capabilities.vision` 为真的模型，其他模型会提示换模型或移除图片。`startPage` 配置空白对话的问候语、任务按钮与模板库。

## 使用时注意

- 需要完整产品接入时优先使用 Classic AI 或 Md Editor AI；仅安装此包不会自动配置可用模型。

## 相关说明

- [相关接入说明](../assistant/README.zh-CN.md)
- [Markdown 编辑器 AI](../../md-editor/ai/README.zh-CN.md)

## 许可

[MIT](./LICENSE.md)；第三方声明见 [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md)。
