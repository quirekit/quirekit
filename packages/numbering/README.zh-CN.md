# @quirekit/numbering

[English](./README.md) | 简体中文

有序编号、项目符号和任务列表的规则：数字怎样写、段落怎样计数、正文前面显示什么。它不依赖任何编辑器，也不读取文件格式，所以各个编辑器和转换工具对同一份列表给出相同的编号。

## 安装

```bash
npm install @quirekit/numbering
```

## 使用方式

按文档顺序把列表段落逐个交给计数器，`key` 相同的段落接着数。

```ts
import { createNumberingCounter, type NumberingLevel } from "@quirekit/numbering";

const levels: NumberingLevel[] = [
  { format: "upperRoman", text: "%1.", start: 1 },
  { format: "decimal", text: "%1.%2", start: 1, isLegal: true }
];
const counter = createNumberingCounter();
counter.next({ key: "a", levels, level: 0 }).text; // "I."
counter.next({ key: "a", levels, level: 1 }).text; // "1.1"
```

- `formatNumber()`按 62 种格式之一写出一个数字，`formatMarker()` 按一级的模板写出编号。
- `startOverride` 从指定的数重新开始，`checked` 表示任务是否完成，`counted` 说明未处理的插入或删除怎样占号。
- `counters()` 返回数到哪里，把它交给 `createNumberingCounter()`，文档的下一部分就能接着数。
- `mergeIndentation()`、`resolveMarkerTab()` 和 `resolvePictureSize()` 决定编号和后面文字的位置。制表位以 twips 为单位，图片大小以磅为单位。
- `readSequenceActions()` 判断一个段落能否重新开始编号，或接着前面的列表编号。
- `numberingPresets` 是内置的列表样式，长度以 twips 为单位。

编号的绘制、字体、颜色和文档编辑由编辑器负责。

## 许可

[MIT](./LICENSE.md)
