# @quirekit/whiteboard-excalidraw

[English](./README.md) | 简体中文

把 Excalidraw 的绘图界面接到 QuireKit 白板数据上，用于拖动、选择和编辑图形。

[白板格式与交换限制](https://docs.quirekit.com/whiteboard/save)

## 安装

```bash
npm install @quirekit/whiteboard-excalidraw
```

## 使用方式

在浏览器中用 `createExcalidrawWhiteboard()` 创建实例，传入挂载容器、当前文档和更新处理。常规应用可以直接使用下方的完整编辑界面。

## 使用时注意

- 单独挂载适配器时引入 `@quirekit/whiteboard-excalidraw/workspace.css`。完整编辑器已包含此样式。
- “素材库”提供内置图形、搜索和收藏。个人素材保存在当前站点的浏览器存储中，同一站点的白板共享。可导入和导出 `.excalidrawlib`，素材不含图片和网页。导入单个文件最多 4 MiB，最多收藏 200 项，每项最多 500 个图形。
- “更多工具”中的“嵌入网页”可保存 HTTP(S) 地址。编辑时点击卡片中央，再选择“加载网页”才会打开 HTTPS 预览。只读状态和图片预览保持静态。部分网站不允许嵌入。
- `embedOrigins` 接受精确来源列表，例如 `["https://docs.example.org"]`。省略时允许用户主动加载任意 HTTPS 来源，传入 `[]` 时仅显示链接。可编辑源包含完整网址，请勿写入凭证或访问密钥。旧版读取器需升级后才能打开含网页卡片的白板。
- 保存时通过适配器读取 QuireKit 数据，不要把绘图库的临时运行状态直接当作文档。
- 组件卸载时释放实例及其监听。

## 相关说明

- [数据工具](../whiteboard/README.zh-CN.md)
- [完整编辑界面](../whiteboard-editor/README.zh-CN.md)

## 许可

[MIT](./LICENSE.md)；第三方声明见 [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md)。
