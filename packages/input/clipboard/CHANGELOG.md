# @quirekit/clipboard

## 0.5.4

## 0.5.3

## 0.5.2

### Patch Changes

- Excerpts that follow their source are no longer treated as something a person pasted. Content with fields inside tracked changes, or fields whose results hold more than text, can now be placed, refreshed and unlinked, and its fields get numbers of their own. Locked controls the excerpt brought no longer stop it from being refreshed or unlinked, while an excerpt inside a control the user locked, or in a protected document, is still refused. Asterisks and underscores in the text stay as they are, and a refused change says why: `protected`, `locked` or `refused`. Programs can mark content they bring from another document with `setQuireDocumentTransfer`.

  跟随来源的引用不再当作用户粘贴处理。修订里有域、或域结果不只是文字的内容，现在也能放入、刷新和断开，域会换上新编号。引用自带的锁住的控件不再妨碍刷新和断开；引用放在用户锁住的控件里、或文档受保护时仍会拒绝。正文里的星号和下划线保持原样，拒绝时会说明原因：`protected`、`locked` 或 `refused`。程序从另一篇文档带入内容时，可以用 `setQuireDocumentTransfer` 标记。

## 0.5.1

### Patch Changes

- Word documents can reuse content from one another. `readWordExcerpt` takes blocks or a heading with everything under it, and `insertWordExcerpt` puts them into another document with their styles, lists and notes. Linked content can be updated in place with `updateWordExcerpt` or turned into ordinary content with `unlinkWordExcerpt`, each as one undo step. It takes the document's styles or keeps its own look. The functions also run on a server through `@quirekit/classic-docx/headless`.

  Word 文档之间可以互相引用内容。`readWordExcerpt` 取出若干段落，或一个标题和它下面的全部内容；`insertWordExcerpt` 把它们连同样式、编号和脚注放进另一篇文档。引用的内容可以用 `updateWordExcerpt` 原处更新，也可以用 `unlinkWordExcerpt` 断开成普通内容，各算一次撤销；格式可以跟随所在文档，也可以保持来源原样。服务端从 `@quirekit/classic-docx/headless` 使用同一组接口。

## 0.5.0

### Patch Changes

- Copying a text box or a footnote now copies everything it holds. A numbered list inside it keeps its own list definition, so the document saves and the numbers do not turn into another list's bullets. Bookmarks, pictures, tables, formulas, page breaks and nested text boxes inside it paste instead of nothing happening, and every pasted footnote gets its own text box. Anything the receiving document cannot hold is left out and reported. Owners describe what their clipboard resources carry with `quireClipboardResourceContent`, and the clipboard collects and remaps that content together with the pasted content.

  复制文本框或脚注时，里面的内容一起复制。框里的编号列表带着自己的编号定义，存盘不再报错，也不会变成另一个列表的项目符号。框里的书签、图片、表格、公式、分页符和嵌套文本框都能粘贴，不再没有反应；每次粘贴的脚注各有自己的文本框。目标文档放不下的内容会略过并提示。功能用 `quireClipboardResourceContent` 交出剪贴板资源里装着的内容，剪贴板会把它和粘贴的内容一起收集、换编号。

- A pasted copy of a footnote, endnote or comment that holds a text box now gets the text of the box, as saving to DOCX does, instead of the box. An extension can change what comes with pasted content before it is read, with the editor prop `quireClipboardPastedResources`.

  复制里面有文本框的脚注、尾注或批注，粘贴后新的一份只留框里的文字，和存成 DOCX 的结果一致。扩展可以用编辑器属性 `quireClipboardPastedResources`，在粘贴内容带来的数据被读取之前先改写它。

- Text copied with a footnote, endnote or text box whose field runs over two paragraphs now pastes with the note and its field under a new identity, and text copied from one text box, note or header into another pastes as their paragraphs. A paste a document rule still refuses as copied goes in as its text, the result says `textOnly`, and Classic shows a notice; when even the text cannot go in, Classic says nothing was pasted.

  复制带脚注、尾注或文本框的文字时，里面跨两段的域现在随注释一起粘贴并换新编号；从一个文本框、注释或页眉复制到另一个里的文字按段落粘贴。文档规则仍不接受原样内容时只粘贴其中的文字，结果带 `textOnly`，Classic 给出提示；连文字也放不进时，Classic 提示未粘贴。

- A table pasted into a paragraph with text stays whole: the paragraph splits at the caret with the table between its halves, or the table goes above it when the caret is at its start. The text around the caret no longer joins the first or last cell, and with tracked changes on the paste is recorded, so it can be rejected. Text copied from inside a block content control is pasted as text, without a new control taking in the paragraph, and a copy that reaches out of a control pastes the control whole, keeping the text around the caret out of it.

  表格粘贴到有文字的段落里保持完整：段落在光标处断开，表格放在两段中间；光标在段首时表格放在段落上方，不多出空段。光标前后的文字不再并进首格或末格；开着修订时整次粘贴记入修订，可以拒绝。从块级内容控件里复制的文字按文字粘贴，不再新建控件把原段落包进去；复制的内容跨出控件时，控件整个贴入，光标前后的文字不会进到控件里。

## 0.4.0

## 0.3.3

## 0.3.2

## 0.3.1

## 0.3.0

## 0.2.1

## 0.2.0

## 0.1.0

### Patch Changes

- Keep lists and pictures when Classic content is pasted into other applications. Copied HTML writes numbered paragraphs as nested `ol`/`ul` lists with start values and list styles, and with Word's `mso-list` references and `@list` definitions, so Word keeps levels, number formats, number text and start values; copied pictures carry their image data as a `data:` address sized in pixels and points. Extensions rewrite copied HTML through the new `quireClipboardHtml` editor prop, and `WordPictureClipboardHtml` writes pictures with the instance media resolver. A media resolver chain now answers synchronously while all of its resolvers do.

  Classic 内容粘贴到其他应用时保留列表与图片。复制的 HTML 把编号段落写成嵌套的 `ol`/`ul`（带起始值与列表样式），并带 Word 的 `mso-list` 引用和 `@list` 定义，Word 粘贴后保留级别、编号格式、编号文字与起始值；复制的图片以 `data:` 地址带上图片数据，并写明像素与磅尺寸。扩展通过新的编辑器属性 `quireClipboardHtml` 改写复制的 HTML，`WordPictureClipboardHtml` 用实例的媒体解析器写出图片。媒体解析链在各解析器都同步返回时同步返回。

- Fix Classic production ruler styles, SVG formula images in PDF, derived fields in protected documents, page-relative picture wrapping and body dragging, HTML list paste with atomic numbering resources, reset-crop action availability, viewport stability while editing picture dimensions, OFD link fragment ranges and per-command font fallback order, and title-cased English spelling suggestions. Keep inherited Word paragraph metrics stable across DOCX/DOTX round trips, share neutral placement geometry through Layout, and preserve rich-paste transform order.

  修复 Classic 生产标尺样式、PDF 中的 SVG 公式、受保护文档的派生域显示、页面相对图片环绕与主体拖动、带原子编号资源的 HTML 列表粘贴、重置裁剪动作可用性、图片尺寸编辑时的视口稳定性、OFD 链接片段范围与逐命令字体兜底顺序，以及英文首字母大写词的拼写建议。继承 Word 段落指标在 DOCX/DOTX 往返中保持一致，中立放置几何统一归于 Layout，富文本粘贴转换保持既有顺序。

- Keep the selected shape's toolbar clickable beside the block handle in Classic. Paste a copied shape next to the selected one, with its own editable text and a single undo step.

  Classic 选中形状时，工具栏和左侧块手柄各自保持可操作。粘贴会在所选形状旁生成带独立可编辑文字的副本，并可一次撤销。

## 0.0.3

## 0.0.2
