# @quirekit/math

## 0.5.4

## 0.5.3

## 0.5.2

## 0.5.1

## 0.5.0

### Patch Changes

- Aligned equations keep the space before `=` and other relations at the alignment point.

  对齐的方程在对齐点保留 `=` 等关系符前面的间距。

- Give formulas the line height Word gives them. In documents with a line grid, lines with fractions or radicals no longer come out one grid line short, so the following text and page breaks stay where Word puts them.

  公式按 Word 的办法占行高。文档有行网格时，含分式或根式的行不再少占一格，后面的内容和分页与 Word 一致。

- Open and edit every equation Word can write. Colors, sizes, bookmarks, tracked changes and spacing settings of an imported equation now stay in place when another part of it is edited, instead of making the whole equation read-only, and are drawn as in Word. The formula language and template gallery gain left scripts, skewed and linear fractions, cancellation, boxes with chosen sides, brackets over and under, harpoon arrows and equation numbers. `updateOmml` applies a LaTeX edit to an existing OMML formula.

  Word 能写出的公式现在都能打开和编辑。导入公式中的颜色、字号、书签、修订和间距设置不再使整条公式只读，改动其他部分时原位保留，并按 Word 的样子显示。公式语法和模板库新增左侧上下标、斜分数与线性分数、约分划线、可选边框、上下方括线、可逆反应箭头和方程编号。`updateOmml` 可把 LaTeX 修改合并进已有的 OMML 公式。

- Word equations place limits where Word does: beside a sum or integral that is drawn small, as in a line of text, a fraction or a script, and above and below it in a displayed equation, including inside its matrices and equation arrays. The vector accent uses a small arrow that fits its letter.

  Word 公式的上下限位置与 Word 一致：正文行内、分式和上下标里的求和与积分画得小，上下限在旁边；独立公式（包括其中的矩阵和方程组）的上下限在上下。向量记号改用与字母相称的小箭头。

## 0.4.0

### Patch Changes

- The Word editor now edits formulas in a centered dialog titled Insert equation or Edit equation, like the other QuireKit editors. Escape closes an open template library first and keeps the draft, and clicking outside no longer discards a changed formula. `MathAuthoringPanel` emits `dirtyChange` when the draft starts or stops differing from the opened source. The highlight around the edited part now lines up with the formula when the editor opens inside an animated dialog.

  Word 编辑器的公式改为在居中的对话框里编辑，标题为“插入公式”或“编辑公式”，与其他 QuireKit 编辑器一致。模板库打开时按 Esc 只收起模板库，草稿保留；公式有改动时点对话框外面不再关闭。`MathAuthoringPanel` 新增 `dirtyChange` 事件，在草稿与打开时的源码变得不同或恢复相同时触发。公式在带动画的对话框中打开时，当前编辑位置的外框不再偏移。

- Formulas with an apostrophe, such as `x'`, `f'(x)` and `\text{it's}`, now draw correctly the first time and every time after. They used to fail once and then show the characters `&apos;`.

  带撇号的公式（如 `x'`、`f'(x)`、`\text{it's}`）现在每次都能正确显示。此前第一次显示失败，之后会露出 `&apos;` 这几个字符。

## 0.3.3

## 0.3.2

## 0.3.1

## 0.3.0

## 0.2.1

## 0.2.0

## 0.1.0

## 0.0.3

## 0.0.2
