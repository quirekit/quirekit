# @quirekit/field-formula

## 0.5.4

## 0.5.3

## 0.5.2

## 0.5.1

## 0.5.0

## 0.4.0

## 0.3.3

## 0.3.2

## 0.3.1

## 0.3.0

## 0.2.1

## 0.2.0

## 0.1.0

### Patch Changes

- Date and time pictures of the `\@` switch, such as `yyyy年M月d日` or `h:mm AM/PM`, can now be rendered with `renderFieldDatePicture()`, and `applyFieldTextCase()` applies the `\* Upper`, `Lower`, `Caps` and `FirstCap` switches.

  现在可以用 `renderFieldDatePicture()` 按 `\@` 开关的日期时间格式（如 `yyyy年M月d日`、`h:mm AM/PM`）显示时间，`applyFieldTextCase()` 按 `\* Upper`、`Lower`、`Caps`、`FirstCap` 开关转换大小写。

- New editor-independent package for calculation formulas such as `=SUM(ABOVE)`: parsing, evaluation through a host resolver, and numeric display pictures.

  新增与编辑器无关的计算公式包，支持 `=SUM(ABOVE)` 等公式的解析、经宿主取值器求值和数字格式显示。

- Field codes such as `SEQ Figure \* ROMAN \s 1` can now be read and written: `parseFieldInstruction()` splits a code into its name, arguments and switches, `formatFieldInstruction()` writes it back, and `renderFieldNumber()` shows a number in the format a `\*` switch names.

  现在可以读写 `SEQ 图 \* ROMAN \s 1` 这样的域代码：`parseFieldInstruction()` 把域代码拆成域名、参数和开关，`formatFieldInstruction()` 再写回去，`renderFieldNumber()` 按 `\*` 开关指定的编号格式显示数字。

- Four editor-independent helpers are now published: `@quirekit/extension-authoring` for extension options and command descriptions, `@quirekit/field-formula` for field codes and table formulas, `@quirekit/pointer` for counting consecutive clicks, and `@quirekit/seal` for drawing seal and name-stamp artwork as SVG or PNG.

  四个与编辑器无关的工具包开始发布：`@quirekit/extension-authoring` 处理扩展选项与命令说明，`@quirekit/field-formula` 解析域代码并计算表格公式，`@quirekit/pointer` 统计连续点击次数，`@quirekit/seal` 把印章与名章的外观画成 SVG 或 PNG。
