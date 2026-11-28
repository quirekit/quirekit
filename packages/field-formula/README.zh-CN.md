# @quirekit/field-formula

[English](./README.md) | 简体中文

读取文档里的域代码（如 `SEQ 图 \* ROMAN`），解析和计算计算公式（如表格里的 `=SUM(ABOVE)`），并按数字格式显示结果。不依赖任何编辑器。

## 安装

```bash
npm install @quirekit/field-formula
```

## 使用方式

用 `analyzeFieldFormulaInstruction()` 检查一条公式指令，再把结果里的 `formula` 和一个取值器交给 `evaluateFieldFormula()`。取值器按单元格地址或方向（`ABOVE`、`LEFT` 等）返回数值，所以宿主决定公式从哪里取数。计算失败时返回失败原因，不会给出替代结果。

`parseFieldInstruction()` 把域代码拆成域名、参数和开关，`formatFieldInstruction()` 再写回去。`renderFieldNumber()` 按 `\*` 开关指定的编号格式显示数字。

## 许可

[MIT](./LICENSE.md)
