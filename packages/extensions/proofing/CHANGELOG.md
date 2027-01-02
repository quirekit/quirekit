# @quirekit/extension-proofing

## 0.5.4

## 0.5.3

## 0.5.2

## 0.5.1

## 0.5.0

### Patch Changes

- Adding, moving or removing a bookmark or an editable range now lands in the right place when the same transaction, such as one AI request, changed earlier text first; removing one no longer deletes characters of the body and fails when its anchors are not where it was found. Notes, floating-object moves and proofing replacements chained after earlier changes are placed correctly too, and `mapTransactionPositionsFromHere` maps positions through only the steps a command adds.

  在同一事务里（例如 AI 的一次调用）先改了前面的文字时，添加、移动、删除书签和可编辑区域现在放在正确的位置；删除时不再误删正文的字，标记不在原处时命令直接失败。接在前面改动之后的脚注插入、浮动对象移动和拼写替换也放得正确；新增 `mapTransactionPositionsFromHere`，只换算命令自己新加的步骤。

## 0.4.0

## 0.3.3

## 0.3.2

## 0.3.1

## 0.3.0

## 0.2.1

## 0.2.0

## 0.1.0

### Patch Changes

- Opening a page with Classic no longer shows the document in substitute fonts and then reflows it. The editor loads the web fonts the initial document needs before its first layout, so the page appears once in its final fonts. Views accept `deferInitialRender` and expose `releaseInitialRender()` and `initialRenderPending`; geometry queries made before the release lay the document out at once. Fonts that load later only trigger a relayout when they belong to a family the layout has measured, so interface font previews no longer reflow the document. `@quirekit/renderer` exports `readQuireNormalLineHeightSamples` for hosts that preload fonts.

  打开 Classic 页面时，不再先用替代字体显示文档、再整篇重排。编辑器在第一次排版前加载初始文档需要的网页字体，页面直接以最终字体出现一次。视图新增 `deferInitialRender` 选项以及 `releaseInitialRender()` 与 `initialRenderPending`；解除前的几何查询会立即完成排版。之后才加载的字体只有属于排版测量过的字体家族时才触发重排，界面里的字体预览不再让文档重排。`@quirekit/renderer` 导出 `readQuireNormalLineHeightSamples`，供预加载字体的宿主使用。

## 0.0.3

## 0.0.2
