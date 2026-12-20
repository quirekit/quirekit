# @quirekit/math-omml

## 0.4.0

### Patch Changes

- Word formulas with a medium space, a determinant or a function named like a built-in property are read back as editable LaTeX instead of staying read-only.

  含中等间距、行列式，或函数名与内置属性同名的 Word 公式，读回后可以编辑，不再是只读。

## 0.3.3

### Patch Changes

- On a document line grid, a line made taller by a formula or an inline picture now keeps its content centred in the grown line, as Word does, instead of leaving all the extra space below. Fractions inside superscripts and subscripts of Word formulas are drawn at the script size instead of one size smaller.

  在文档行网格上，被公式或行内图片撑高的行现在与 Word 一样让内容在行内垂直居中，不再把多出的空间全部留在下方。Word 公式上下标中的分式按上标字号显示，不再小一级。

- `ommlToLatex` now decodes Word equation arrays (`m:eqArr`) that use a single alignment column (`&`) without `m:maxDist="1"` (such as piecewise functions created in Word's Equation Tools) into `aligned`, and `sameOmml` / `ommlFingerprint` treat `m:maxDist` as equivalent on single-alignment equation arrays while keeping multi-column arrays without `m:maxDist` read-only.

  `ommlToLatex` 现在支持将 Word 方程组（`m:eqArr`）中单列对齐（含单个 `&`）且未设置 `m:maxDist="1"` 的公式（例如 Word 公式工具插入的分段函数）解码为 `aligned` 并开放编辑；`sameOmml` 与 `ommlFingerprint` 在单列对齐方程组上视 `m:maxDist` 等价，同时继续对未启用 `m:maxDist` 的多列方程组保持只读保护。

- Word formulas draw fractions at Word's sizes: skewed fractions, fractions inside other fractions and fractions in scripts keep the size of their surroundings, and only the outermost fraction of an inline formula is drawn smaller.

  Word 公式按 Word 的大小绘制分数：斜分式、分数里的分数和上下标里的分数保持所在位置的字号，只有行内公式最外层的分数缩小显示。

## 0.3.2

## 0.3.1

## 0.3.0

## 0.2.1

## 0.2.0

## 0.1.0

## 0.0.3

## 0.0.2
