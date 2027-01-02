# @quirekit/math-mathjax

## 0.5.4

## 0.5.3

## 0.5.2

## 0.5.1

## 0.5.0

### Patch Changes

- Give formulas the line height Word gives them. In documents with a line grid, lines with fractions or radicals no longer come out one grid line short, so the following text and page breaks stay where Word puts them.

  公式按 Word 的办法占行高。文档有行网格时，含分式或根式的行不再少占一格，后面的内容和分页与 Word 一致。

- Changes inside formulas now show in place as in Word: deleted parts stay visible and are struck through, with a line across deleted fractions, radicals and other structures, and inserted parts take the color of their reviewer.

  公式里的修订现在直接显示在原位，与 Word 相同：删掉的部分仍看得见并划掉，删掉的分式、根号等结构有一条线横穿过去；插入的部分用审阅者的颜色。

- Open and edit every equation Word can write. Colors, sizes, bookmarks, tracked changes and spacing settings of an imported equation now stay in place when another part of it is edited, instead of making the whole equation read-only, and are drawn as in Word. The formula language and template gallery gain left scripts, skewed and linear fractions, cancellation, boxes with chosen sides, brackets over and under, harpoon arrows and equation numbers. `updateOmml` applies a LaTeX edit to an existing OMML formula.

  Word 能写出的公式现在都能打开和编辑。导入公式中的颜色、字号、书签、修订和间距设置不再使整条公式只读，改动其他部分时原位保留，并按 Word 的样子显示。公式语法和模板库新增左侧上下标、斜分数与线性分数、约分划线、可选边框、上下方括线、可逆反应箭头和方程编号。`updateOmml` 可把 LaTeX 修改合并进已有的 OMML 公式。

- The size, color, highlight, shading and lines applied to an equation in the editor are written into the DOCX equation and stay editable after it is opened again. Equations also follow theme colors, character styles and the color of their paragraph, use the row and column spacing set in Word, and show highlighting as one continuous band. In `@quirekit/math-omml`, `applyWordFractionSizes` is now `applyWordLayout`, and `resolveOmmlFormat` turns theme colors and character styles into literal formatting before display.

  在编辑器里给公式设置的字号、颜色、突出显示、底纹和线条会写进 DOCX 的公式，重新打开后仍可修改。公式还会跟随主题色、字符样式和所在段落的颜色，采用 Word 中设置的行距与列距，突出显示连成一整条。`@quirekit/math-omml` 的 `applyWordFractionSizes` 更名为 `applyWordLayout`，新增 `resolveOmmlFormat`，在显示前把主题色和字符样式换成具体格式。

## 0.4.0

## 0.3.3

## 0.3.2

## 0.3.1

## 0.3.0

## 0.2.1

## 0.2.0

## 0.1.0

## 0.0.3

## 0.0.2
