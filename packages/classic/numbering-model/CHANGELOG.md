# @quirekit/classic-numbering-model

## 0.4.0

### Patch Changes

- Documents whose font names are not plain identifiers, such as the `仿宋_GB2312;仿宋` lists LibreOffice writes, now open and lay out instead of failing with "Could not resolve … as a font"; text and list numbers in such fonts keep their font size and weight.

  字体名不是普通标识符的文档（例如 LibreOffice 写出的“仿宋\_GB2312;仿宋”）现在可以正常打开和排版，不再报“Could not resolve … as a font”；使用这类字体的正文和列表编号也保留字号与粗细。

- Characters of a list number that a right-to-left paragraph orders right to left, such as the brackets of “(1)” or the period of “1.”, now use the complex-script font as Word does, while digits keep the Latin font.

  从右到左段落中按从右到左方向排列的编号字符（如“(1)”的括号、“1.”的句点）按 Word 规则使用复杂文字字体，数字仍用西文字体。

- List numbers pick a font for each character from the Latin, East Asian, and complex-script fonts as Word does, so a Chinese number such as “五、” uses the paragraph's East Asian font instead of its Latin font; paragraph marks keep all three script fonts and the font hint.

  编号按 Word 规则逐字选择西文、东亚或复杂文字字体，“五、”等中文编号使用段落的中文字体而不再使用西文字体；段落标记保留三种文种字体和字体提示。

- List numbers that mix scripts, such as “第 1 条” or “1、”, now draw each run of characters in its own Latin or East Asian font as Word does, instead of relying on browser fallback through one combined font list.

  混合文种的编号（如“第 1 条”“1、”）按 Word 规则逐段使用各自的西文或中文字体绘制，不再依赖单个合并字体列表的浏览器回退。

## 0.3.3

## 0.3.2

### Patch Changes

- The custom numbering dialog can now add, move or remove a level's "Add tab stop at" position, and the tab stops dialog can set the document's default tab interval, both as Word stores them. The default numbering layout policy is unchanged.

  自定义编号对话框现在可以逐级添加、移动或移除“制表位添加位置”，制表位对话框可以设置整篇文档的默认制表位，两者都按 Word 的数据写入。默认的编号排版策略不变。

- Classic can now remove only direct formatting, as Word's Ctrl+Space and Ctrl+Q do: the new `resetCharacterFormatting()` and `resetParagraphFormatting()` commands keep paragraph styles such as Heading 1, while Clear formatting still matches Word's Clear All Formatting. Both are bound to Ctrl+Space and Ctrl+Q and appear in the text context menu under Clear formatting.

  Classic 现在可以像 Word 的 Ctrl+Space 与 Ctrl+Q 一样只去掉直接格式：新命令 `resetCharacterFormatting()` 与 `resetParagraphFormatting()` 保留标题 1 等段落样式，“清除格式”仍对应 Word 的“清除所有格式”。两条命令绑定 Ctrl+Space 与 Ctrl+Q，并出现在文本右键菜单的“清除格式”子菜单中。

- Bullets written in the Symbol or Wingdings font and picture bullets now display as in Word instead of missing-glyph boxes. Symbol dots, Wingdings arrows, squares and check marks show as their Unicode equivalents, and picture bullets show their image scaled with the marker font size. The original font, character and picture are kept on export.

  用 Symbol 或 Wingdings 字体写的项目符号以及图片项目符号现在与 Word 显示一致，不再是缺字方框：Symbol 圆点、Wingdings 箭头、方块和对勾显示为对应的 Unicode 字符，图片项目符号按编号字号缩放显示图片。导出时保留原字体、原字符和图片。

## 0.3.1

## 0.3.0

## 0.2.1

## 0.2.0

### Patch Changes

- The AI can give a list any marker pattern, such as "1.1." for a second level or "第一章", and can draw page borders around every section or one section through the new `setWordPageBorders` command; the page setting line shows the current borders.

  AI 可以把列表设成任意编号形式，如二级的“1.1.”或“第一章”；新增 `setWordPageBorders` 命令，可给全部节或指定节加页面边框，“页面”设置行同时显示当前页面边框。

## 0.1.0

### Patch Changes

- Keep lists and pictures when Classic content is pasted into other applications. Copied HTML writes numbered paragraphs as nested `ol`/`ul` lists with start values and list styles, and with Word's `mso-list` references and `@list` definitions, so Word keeps levels, number formats, number text and start values; copied pictures carry their image data as a `data:` address sized in pixels and points. Extensions rewrite copied HTML through the new `quireClipboardHtml` editor prop, and `WordPictureClipboardHtml` writes pictures with the instance media resolver. A media resolver chain now answers synchronously while all of its resolvers do.

  Classic 内容粘贴到其他应用时保留列表与图片。复制的 HTML 把编号段落写成嵌套的 `ol`/`ul`（带起始值与列表样式），并带 Word 的 `mso-list` 引用和 `@list` 定义，Word 粘贴后保留级别、编号格式、编号文字与起始值；复制的图片以 `data:` 地址带上图片数据，并写明像素与磅尺寸。扩展通过新的编辑器属性 `quireClipboardHtml` 改写复制的 HTML，`WordPictureClipboardHtml` 用实例的媒体解析器写出图片。媒体解析链在各解析器都同步返回时同步返回。

- Fix Classic production ruler styles, SVG formula images in PDF, derived fields in protected documents, page-relative picture wrapping and body dragging, HTML list paste with atomic numbering resources, reset-crop action availability, viewport stability while editing picture dimensions, OFD link fragment ranges and per-command font fallback order, and title-cased English spelling suggestions. Keep inherited Word paragraph metrics stable across DOCX/DOTX round trips, share neutral placement geometry through Layout, and preserve rich-paste transform order.

  修复 Classic 生产标尺样式、PDF 中的 SVG 公式、受保护文档的派生域显示、页面相对图片环绕与主体拖动、带原子编号资源的 HTML 列表粘贴、重置裁剪动作可用性、图片尺寸编辑时的视口稳定性、OFD 链接片段范围与逐命令字体兜底顺序，以及英文首字母大写词的拼写建议。继承 Word 段落指标在 DOCX/DOTX 往返中保持一致，中立放置几何统一归于 Layout，富文本粘贴转换保持既有顺序。

- Resolve list markers by visiting numbered paragraphs only, instead of every paragraph of the document on each keystroke.

  解析列表编号时只访问带编号的段落，不再每次按键遍历全部段落。

- Paragraph formatting is now stored without its unset fields, through one shared normalization used by import, every formatting command and tracked paragraph-property changes. Documents get smaller, formatting reads the same, and changes tracked on paragraphs saved in the earlier form still compare correctly.

  段落格式改为不保存未设置的字段，导入、各格式命令和段落属性修订都经同一个归一化函数。文档更小，格式读取结果不变；按旧格式保存的段落在修订中仍能正确比较。

- Move numbering counter formatting into the editor-neutral `@quirekit/renderer/text-counters` entry as `formatTextCounter`. `@quirekit/classic-numbering-model` re-exports it as `formatWordNumberingCounter` with unchanged behaviour, so Classic and the OFD editor share one implementation of decimal, letter, Roman, East Asian and language-aware counters.

  把编号计数格式化移入不依赖编辑器的 `@quirekit/renderer/text-counters` 入口，名为 `formatTextCounter`。`@quirekit/classic-numbering-model` 以 `formatWordNumberingCounter` 原样再导出，行为不变，Classic 与 OFD 编辑器共用同一套十进制、字母、罗马、东亚及语言相关计数实现。

## 0.0.3

## 0.0.2

### Patch Changes

- The Block editor now declares how its content merges in collaboration, and block identities are no longer rewritten when a peer receives a collaborative change. Numbering and table merge rules live in the shared models, so Classic and Block use the same ones.

  Block 编辑器现在声明了协同时内容如何合并，成员收到协同改动时不再改写块身份。编号与表格的合并规则放在共享模型包中，Classic 与 Block 共用。

- Preserve legacy Word document default tab intervals through DOCX and LitAST, and consume them in Classic ordinary text after explicit stops and across hanging indents. Keep plain paragraphs on their existing layout path and share the validated default with numbering.

  保留旧版 Word 文档默认制表间隔并贯通 DOCX、LitAST 与 Classic 普通文字布局，超过显式位置后继续默认网格，悬挂首行优先到缩进边缘；无 Tab 段落保留原布局路径，编号共享同一有效缺省值。

- Continue default ancestor counters when an imported or edited multilevel list starts with a child or skips a parent level. Preserve zero starts, declared restart triggers and independent instances. Implicit prefixes of non-root levels marked never-restart remain outside this correction.

  多级列表从子级开始或跳过父级时，后续实际父级编号接续已建立的默认祖先计数，保留零起点、声明的重启触发层及独立实例。非顶层永不重启层的隐式前缀仍不在本次修复范围。

- Accept the standard numeric list tab alignment in numbering levels, matching the paragraph model and preserving imported list starts, marker formatting, and level definitions.

  编号级别接纳标准的 num 列表制表位，与段落模型保持一致，保留导入列表的起点、标记格式与级别定义。

- New lists and custom list definitions get random ids (`quirekit-num-<uuid>`, `quirekit-preset-abstract-<uuid>`) instead of the next number from the document's counter, so two people creating lists in one shared document no longer end up in the same list with one list's style. DOCX export still writes sequential numeric ids.

  新建列表与自定义列表定义使用随机 id（`quirekit-num-<uuid>`、`quirekit-preset-abstract-<uuid>`），不再取文档计数器的下一个编号，两人在同一份共享文档中新建列表时不会再并成同一个列表、套用同一种样式。导出 DOCX 时仍写出连续的数字编号。

- Preserve zero numbering starts through LitAST, DOCX parsing and regeneration, Classic commands, previews and AI format values. Keep instance and replacement-level starts distinct, restore pending main-body sequence identities through validated revision preservation, and keep accepted range-format no-ops from being retried per paragraph. Pending style-bound or auxiliary-story numbering remains outside this preservation path.

  打通 LitAST、DOCX 解析与再生成、Classic 命令、预览及 AI 格式值的零起点，分别保留实例和完整层级的起点；通过校验后的修订保留数据恢复待审正文序列身份，并防止成功无变化的范围格式被拆成逐段重试。该保留路径尚不支持编号样式消费者或辅助 Story 的待审编号。
