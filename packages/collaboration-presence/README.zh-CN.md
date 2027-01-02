# 协作者光标与远程文本选区展示

[English](./README.md) | 简体中文

`@quirekit/collaboration-presence` 是与协同算法无关的 presence 层。Steps、Yjs 或其他 provider
只需把远端锚点解析到当前 PM 文档，再调用同一个接口。它不依赖 B 包、Yjs、Classic、Word、
网络协议或持久化，不改变文档、selection 或历史。

```ts
import { mountPresenceLayer } from '@quirekit/collaboration-presence'

const layer = mountPresenceLayer({
  view: editor.view,
  viewport: documentViewport,
  label: peer => peer.name,
  // 可选：光标层挂在哪个元素里，默认是 viewport 的父元素。
  container: documentArea,
})

// Provider 必须完成身份校验、租约、位置映射，并排除自己的连接。
layer.update({
  document: editor.state.doc,
  participants: [{
    id: 'connection-b', userId: 'bob', name: 'Bob', color: '#2879c8',
    activity: 'editing', selection: { anchor: 4, head: 9 },
  }],
})

// View 重挂载时销毁旧层，再绑定新的 view/viewport。
layer.destroy()
```

快照中的 `document` 是确切不可变对象身份。过期、已删除、未排版或不可见的位置不绘制。
当前绘制选区 head 处的光标和姓名标签，并逐行绘制文本范围的透明高亮。
范围消费可选公共 `view.getTextRangeRects(range, sourceDocument)`，不会借用或修改本机 selection，
也不触发本机格式菜单；没有匹配几何时不画虚假的包围盒。`PresenceView` 是最小结构合同，
已有 Core view 可直接提供光标几何；可选的逐行范围查询由 mounted view 或宿主适配器提供。
结构化格/块离散选区与重复 Story occurrence 尚未提供完整范围能力。
标签文字由宿主本地化；使用 `textContent`，不接受参与者 HTML。DOM 层透明且不拦截输入，
在公共 client CSS 坐标下按 viewport 逐段裁剪。滚动、缩放与 geometry 更新共用一个 RAF，
先读几何再写样式；工作量随参与者、retained 范围和可见矩形计量。销毁会
释放所有监听、观察器、RAF 与 DOM。

提供 `onGeometryUpdate` 的 mounted view 中，Core 接受新文档后先等对应几何帧发布，
再用新锚点测量；这段间隙保留上一份可见内容对应的展示，不查询旧几何或重建光标。
位置/活动变化复用同一连接 id 的节点，显式 null 或撤回仍会清理。heartbeat 版本过渡的
锚点映射与请求 lease 属于 provider，不能通过保留陈旧像素代替。

Steps 的适配器将已确认版本与本地 pending 映射到上述合同；Yjs 的适配器将 CRDT
相对位置映射到上述合同。两者可独立接入，不需要引入另一方的协议或服务器。

验证：`pnpm --filter @quirekit/collaboration-presence test`、`typecheck`、`build`；
浏览器集成应另外验证所用 mounted view 的范围几何、滚动、缩放和光标连续性。

## 许可

[MIT](./LICENSE.md)
