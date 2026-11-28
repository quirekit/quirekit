# @quirekit/extension-authoring

[English](./README.md) | 简体中文

编写扩展时与引擎无关的公共契约：选项的合并与继承解析、命令描述，以及链接地址、分隔线样式、文本排序这几项各编辑器共用的规范化规则。不依赖任何编辑器。

## 安装

```bash
npm install @quirekit/extension-authoring
```

## 使用方式

`@quirekit/core` 和 MSFE 内核在本包之上实现各自的扩展 API。写普通扩展用所在编辑器的包即可，例如 `@quirekit/core` 的 `defineCommand`；自己做引擎适配层，或者要在编辑器之外复用同一套规范化规则时，直接用本包。

给命令附上描述，之后从实际安装的命令上读回：

```ts
import { describeCommand, getCommandDescription } from "@quirekit/extension-authoring";

const setHeading = describeCommand((options: { level: number }) => applyHeading(options), {
  description: "Turns the block into a heading.",
  params: { type: "object", properties: { level: { type: "integer", minimum: 1, maximum: 6 } }, required: ["level"] },
  target: "block"
});

getCommandDescription<{ description: string }>(setHeading)?.description;
```

本包包含：

- 选项与继承：`resolveOptions()` 沿扩展的继承链算出默认选项并合并配置；`field()` 和 `hook()` 取最近一层定义的字段和钩子，钩子里可以调用上一层；`mergeOptions()`、`cloneValue()` 处理选项值。
- 命令描述：`describeCommand()`、`getCommandDescription()` 和 `CommandDescriptor` 类型，包括参数的 JSON Schema、作用目标和风险等级。
- 链接：`normalizeLinkHref()`、`isAllowedLinkHref()`、`normalizeLinkDisplayText()` 校验并规范化链接地址与显示文字。
- 分隔线：`horizontalRulePresets`、`defaultHorizontalRuleStyle` 和 `normalizeHorizontalRuleStyle()`。
- 文本排序：`readTextSortValue()`、`compareTextSortValues()`、`orderTextSortItems()` 按文本、数字、日期三种键类型比较和排序。

## 使用时注意

- 命令描述只是事实说明，不代表命令可以执行，也不解释引擎的目标；是否开放给 AI 由使用它的运行时决定。
- 合并选项时，对象逐层合并，数组和函数整体替换。

## 许可

[MIT](./LICENSE.md)；第三方声明见 [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md)。
