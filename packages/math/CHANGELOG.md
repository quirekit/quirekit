# @quirekit/math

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
