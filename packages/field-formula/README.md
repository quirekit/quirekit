# @quirekit/field-formula

English | [简体中文](./README.zh-CN.md)

Reads field codes in documents, such as `SEQ Figure \* ROMAN`, and parses and evaluates calculation formulas, such as `=SUM(ABOVE)` in a table, displaying results with numeric pictures. It depends on no editor.

## Installation

```bash
npm install @quirekit/field-formula
```

## Usage

Check an instruction with `analyzeFieldFormulaInstruction()`, then pass its `formula` and a resolver to `evaluateFieldFormula()`. The resolver returns numbers for cell addresses and directions such as `ABOVE` or `LEFT`, so the host decides where a formula reads from. A failed calculation returns its reason and never a replacement result.

`parseFieldInstruction()` splits a field code into its name, arguments and switches, and `formatFieldInstruction()` writes it back. `renderFieldNumber()` renders a number in the format a `\*` switch names.

## License

[MIT](./LICENSE.md)
