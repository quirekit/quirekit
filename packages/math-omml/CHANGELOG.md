# @quirekit/math-omml

## 0.5.4

## 0.5.3

## 0.5.2

## 0.5.1

## 0.5.0

### Patch Changes

- Convert Equation Editor 3.0 and MathType objects into editable equations. Double-click an equation from an earlier Word version to convert it, or every such equation in the document; a single undo restores the original object. Objects stay unchanged until then, and an equation that cannot be converted completely stays as it is and names the unsupported part. Equations in DOC files keep their data on conversion to DOCX, and dots above letters in their previews no longer appear as `&`.

  公式编辑器 3.0 和 MathType 的公式对象可以转换为可编辑公式。双击旧版 Word 的公式即可转换这一个，或一次转换文档中的全部旧公式；一次撤销就能恢复原对象。转换前对象保持不变；不能完整转换的公式保持原样，并说明不支持的部分。DOC 文件转为 DOCX 时保留公式数据，预览图中字母上方的点不再显示成 `&`。

- Changes inside formulas are now listed, can be accepted or rejected one by one or all at once, and are saved the way Word writes them; the change of a formula inserted or deleted whole is kept on saving, fractions and roots included.

  公式里的修订现在会列出来，可以单独或全部接受、拒绝，存盘照 Word 的写法；整个插入或删除的公式存盘后保留修订，分式、根号也带标记。

- Changes inside formulas now show in place as in Word: deleted parts stay visible and are struck through, with a line across deleted fractions, radicals and other structures, and inserted parts take the color of their reviewer.

  公式里的修订现在直接显示在原位，与 Word 相同：删掉的部分仍看得见并划掉，删掉的分式、根号等结构有一条线横穿过去；插入的部分用审阅者的颜色。

- Open and edit every equation Word can write. Colors, sizes, bookmarks, tracked changes and spacing settings of an imported equation now stay in place when another part of it is edited, instead of making the whole equation read-only, and are drawn as in Word. The formula language and template gallery gain left scripts, skewed and linear fractions, cancellation, boxes with chosen sides, brackets over and under, harpoon arrows and equation numbers. `updateOmml` applies a LaTeX edit to an existing OMML formula.

  Word 能写出的公式现在都能打开和编辑。导入公式中的颜色、字号、书签、修订和间距设置不再使整条公式只读，改动其他部分时原位保留，并按 Word 的样子显示。公式语法和模板库新增左侧上下标、斜分数与线性分数、约分划线、可选边框、上下方括线、可逆反应箭头和方程编号。`updateOmml` 可把 LaTeX 修改合并进已有的 OMML 公式。

- The size, color, highlight, shading and lines applied to an equation in the editor are written into the DOCX equation and stay editable after it is opened again. Equations also follow theme colors, character styles and the color of their paragraph, use the row and column spacing set in Word, and show highlighting as one continuous band. In `@quirekit/math-omml`, `applyWordFractionSizes` is now `applyWordLayout`, and `resolveOmmlFormat` turns theme colors and character styles into literal formatting before display.

  在编辑器里给公式设置的字号、颜色、突出显示、底纹和线条会写进 DOCX 的公式，重新打开后仍可修改。公式还会跟随主题色、字符样式和所在段落的颜色，采用 Word 中设置的行距与列距，突出显示连成一整条。`@quirekit/math-omml` 的 `applyWordFractionSizes` 更名为 `applyWordLayout`，新增 `resolveOmmlFormat`，在显示前把主题色和字符样式换成具体格式。

- Word equations place limits where Word does: beside a sum or integral that is drawn small, as in a line of text, a fraction or a script, and above and below it in a displayed equation, including inside its matrices and equation arrays. The vector accent uses a small arrow that fits its letter.

  Word 公式的上下限位置与 Word 一致：正文行内、分式和上下标里的求和与积分画得小，上下限在旁边；独立公式（包括其中的矩阵和方程组）的上下限在上下。向量记号改用与字母相称的小箭头。

- Piecewise functions keep their column alignment between the editor and Word: `cases` is written with left-aligned columns, and a brace around centered columns, which Word's own LaTeX input produces, is shown centered instead of left-aligned.

  分段函数的列对齐在编辑器和 Word 之间保持一致：`cases` 写成左对齐的列；大括号里居中的列（Word 自己输入 LaTeX 时的写法）按居中显示，不再变成左对齐。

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
