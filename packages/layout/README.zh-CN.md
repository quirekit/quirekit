# @quirekit/layout

[English](./README.md) | 简体中文

处理文字换行、分页和表格尺寸计算，为文档视图提供排版基础。 **这是内部实现包，接口可能随版本变化。**

## 使用方式

正常接入请使用 `@quirekit/view` 或 Classic。该包单独发布是为了让这些公开包可以正常安装；维护底层实现时再直接使用。

视图内部仅需词边界时可使用 `@quirekit/layout/text/words`，复用统一分词和词范围查询，不加载字体塑形或 WASM。

绘制适配器可从 `@quirekit/layout/table` 复用 `expandQuireTableBorderPaintStrokes`、
`resolveQuireTableBorderLineDash` 和 `resolveQuireTableBorderOccupancy`，统一实线、双线与虚线的线带和笔画。
输入输出为布局 CSS 像素；OFD 等格式在所属适配层换算单位，公共函数不读取格式节点。

## 使用时注意

- 排版和字体设置应通过所属产品的配置入口传入，避免应用依赖内部结构。

## 相关说明

- [文档视图](../view/README.zh-CN.md)
- [Classic 编辑器](../classic-editor/README.zh-CN.md)

## 许可

[MIT](./LICENSE.md)；第三方声明见 [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md)。
