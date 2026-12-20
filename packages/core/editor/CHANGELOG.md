# @quirekit/core

## 0.4.0

### Patch Changes

- Classic keeps text with a shared DOCX width on one line across formatting changes, including compressed headings with extra spacing after the last character. Changing the character scale releases the shared width and applies the new percentage to the selection. Undo restores the original width.

  Classic 导入 DOCX 时，同一组“调整宽度”的文字会整组排版，即使字距或颜色不同，压缩标题的末字也不会单独换行。手动修改字符缩放时会解除该组定宽，只改变选中文字的比例。撤销可恢复原来的定宽。

## 0.3.3

### Patch Changes

- Text draws Word's text fill, text outline and text shadow effects, including gradient and hollow WordArt text, in both Canvas and SVG, and keeps them through DOCX import and export. The text panel's new WordArt effects section sets the fill, outline and shadow of the selected text.

  文字按 Word 的方式绘制文本填充、文本轮廓和文字阴影效果，包括渐变艺术字和空心字，Canvas 与 SVG 两种渲染方式一致，DOCX 导入导出后保持不变。文字面板新增“艺术字效果”分组，可以设置所选文字的填充、轮廓和阴影。

## 0.3.2

### Patch Changes

- Character borders from Word (`w:bdr`) now display around the text: adjacent runs with the same border share one box, and double borders paint both lines in Canvas and SVG. The border is kept as a `textBorder` attribute on the textStyle mark and written back on export.

  Word 的字符边框（`w:bdr`）现在会显示在文字周围：相邻且边框相同的文字共用一个框，双线边框在 Canvas 与 SVG 中都画出两条线。边框作为 textStyle 标记的 `textBorder` 属性保存，导出时写回。

- Floating pictures and shapes placed by alignment can now be dragged with any wrapping style; the drop keeps the same reference and stores the new offset. Switching between moving with text and fixing on the page rebases both axes without moving the object, DOCX export no longer fails for a page-placed object set to move with text, and a new More Layout Options dialog edits the horizontal and vertical reference and offset.

  按对齐方式定位的浮动图片与形状在任何环绕方式下都能拖动，放手后保留原定位基准并写入新偏移。切换“随文字移动”与“固定在页面上”时两个方向都换算基准、位置不变；按页面定位的对象改为随文字移动后导出 DOCX 不再失败；新增“其他布局选项”对话框，可修改水平、垂直定位基准与偏移。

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

- Name Wang Yishuai (王一帅) and 上海轻书远行信息科技有限公司 as the copyright holders in the MIT license text and third-party notices of every package, and add `author` and `contributors` to the package manifests. The license terms are unchanged.

  所有包的 MIT 许可文本与第三方声明把著作权人写为王一帅与上海轻书远行信息科技有限公司，包清单增加 `author` 与 `contributors` 字段。许可条款不变。

- Make lookups in parents with many children independent of their position: pruned traversals compare a wide parent with its previous version instead of testing every child, and the display list reads paragraph text and task state through an offset index. Typing near the end of a long flat document no longer walks the blocks before the caret for these lookups.

  子节点很多的父节点上的查找不再随位置变慢：剪枝遍历只和上一个版本比较子节点，显示列表取段落文字与任务状态改用偏移表二分。在长文档末尾输入时，这些查找不再从头数过前面的块。

- Render weights beyond regular and bold from font names. A weight face name such as `Noto Sans SC Light`, `Calibri Light` or `Noto Serif SC Black` falls back to its typographic family at that weight, so canvas measurement, painting and export use the light, medium, semibold or black face; bold on such a font goes one weight heavier. The document keeps the font name unchanged, and the Classic font list offers these weights for application-mounted families that declare them.

  文字可以按字体名呈现常规和加粗以外的字重。`Noto Sans SC Light`、`Calibri Light`、`Noto Serif SC Black` 这类字重字体名缺失时，按同一字族的对应字重绘制，画布量宽、绘制与导出都使用细体、中粗、半粗或特粗字面；这类字体再加粗时加重一档。文档中的字体名保持不变，Classic 字体下拉为声明了多字重的挂载字族列出这些字重。

- Importing a document no longer shows it in fallback fonts first and then reflows it. Import services can await `context.prepareDocument(document)` before committing; Classic uses it to load the web-font faces covering the document's text, within three seconds, so the first layout already measures with the final fonts. Views now relayout on a font `loadingdone` only when new faces actually finished loading, and `refreshFontMetrics({ relayout: false })` resets measurements without scheduling a relayout.

  导入文档时不再先用替代字体显示、再整篇重排。导入服务可以在提交前等待 `context.prepareDocument(document)`；Classic 借此在三秒内加载覆盖文档文字的网页字体，首次排版就用最终字体测量。视图收到字体 `loadingdone` 时，只有确实有新字体加载完成才重排；`refreshFontMetrics({ relayout: false })` 只重置测量、不安排重排。

- Opening a document from JSON lets nodes with the same type, attributes and marks share one attributes object and one mark set, the way word processors keep one copy of repeated formatting. The document is unchanged and every node remains its own object. On a 177-page Word document the production build's resident heap drops from 416 to 358 MiB and the smallest JS heap that can open it from about 820 to 760 MiB.

  由 JSON 打开文档时，类型、属性与标记都相同的节点共用同一个属性对象和同一组标记，如同文字处理软件只保存一份重复的格式。文档内容不变，每个节点仍是独立对象。177 页的 Word 文档在生产构建下常驻堆从 416 MiB 降到 358 MiB，能打开它的最小 JS 堆从约 820 MiB 降到 760 MiB。

- Add reusable OFD extensions with `Extension.create()`, configuration, inheritance, instance-local lifecycle state, described commands and atomic command chains. Share engine-neutral configuration and command-description contracts with Classic and MSFE while preserving existing APIs and source-preserving OFD transactions. Command descriptions prepare OFD for AI integration without exposing model tools yet.

  OFD 新增 `Extension.create()`、配置继承、实例独立生命周期状态、自描述命令和原子命令链。与 Classic、MSFE 复用无引擎依赖的配置及命令描述合同，同时保留旧接口与原件保留事务。命令描述为 OFD AI 接入提供基础，本轮尚未开放模型工具。

- Opening a page with Classic no longer shows the document in substitute fonts and then reflows it. The editor loads the web fonts the initial document needs before its first layout, so the page appears once in its final fonts. Views accept `deferInitialRender` and expose `releaseInitialRender()` and `initialRenderPending`; geometry queries made before the release lay the document out at once. Fonts that load later only trigger a relayout when they belong to a family the layout has measured, so interface font previews no longer reflow the document. `@quirekit/renderer` exports `readQuireNormalLineHeightSamples` for hosts that preload fonts.

  打开 Classic 页面时，不再先用替代字体显示文档、再整篇重排。编辑器在第一次排版前加载初始文档需要的网页字体，页面直接以最终字体出现一次。视图新增 `deferInitialRender` 选项以及 `releaseInitialRender()` 与 `initialRenderPending`；解除前的几何查询会立即完成排版。之后才加载的字体只有属于排版测量过的字体家族时才触发重排，界面里的字体预览不再让文档重排。`@quirekit/renderer` 导出 `readQuireNormalLineHeightSamples`，供预加载字体的宿主使用。

- Text can be raised or lowered by a number of points, as Word's Font › Position does: the value is read from and written to DOCX, the run is drawn at the offset and a large raise or lowering makes room in the line, the Text panel offers a Position field, and tracked formatting changes record and describe it.

  文字支持按磅提升或降低，与 Word“字体 → 位置”一致：DOCX 读写该设置，绘制时按偏移移动文字，偏移较大时行高随之增加；文本面板提供“位置”输入，格式修订会记录并在审阅中显示。

## 0.0.3

## 0.0.2

### Patch Changes

- Typing in long documents does less work per keystroke. The delete observer no longer replays a transaction that removed nothing, and the block catalog collects block facts on first use instead of on every document change.

  长文档中每次按键的计算量更小：删除观察器不再重放未删除任何内容的事务，块目录改为首次读取时才收集块信息，而不是每次文档变化都重建。

- Mounted views add an optional `getStructuredRangeRects(range, sourceDocument)` query that returns the client boxes of the table cells inside a range, so a remote cell selection can be drawn as whole cells like the local one.

  挂载视图新增可选查询 `getStructuredRangeRects(range, sourceDocument)`，返回范围内各表格单元格在页面中的框，协作者的单元格选区因此能像本地一样画成整格底色。
