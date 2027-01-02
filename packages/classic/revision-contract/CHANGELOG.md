# @quirekit/classic-revision-contract

## 0.5.4

## 0.5.3

## 0.5.2

## 0.5.1

## 0.5.0

### Patch Changes

- A content control whose shell alone was inserted or deleted with tracking on, whether inline, around paragraphs, on a table row or on a table cell, is now decided as Word does: accepting the deletion or rejecting the insertion removes the control and keeps its text, and the opposite keeps the control. Text inside it keeps its own revisions. A control inserted or deleted together with all its content is still removed or kept with the content. Row and cell controls also save their revision as range markers around the control.

  修订状态下只插入或只删除内容控件外壳（行内、段落外、表格行或单元格上的控件）时，照 Word 决定：接受删除或拒绝插入只去掉控件，文字留下；反过来留下控件。控件里的文字各自保留自己的修订。控件连同全部内容一起插入或删除的，仍随内容一起去掉或留下。行、单元格上的控件保存时也在控件两端写出范围标记。

- With track changes on, deleting a table row another reviewer inserted and nobody has decided yet now records the deletion and keeps their insertion, saved as `w:ins` followed by `w:del` in the row properties. Rows Word saved that way open as a pending deletion over a pending insertion instead of an unmarked row. Rejecting only the deletion leaves the insertion pending; rejecting everything removes the row.

  开着修订删除别人插入、还没决定的表格行时，记成删除并保留原来的插入，存盘时行属性里先写 `w:ins` 再写 `w:del`；以前删不掉。Word 这样存的行打开后也是“插入后又删除”，不再变成没有修订的普通行。只拒绝删除时插入仍待决定，全部拒绝时这一行去掉。

- With track changes on, changing the data or look of a chart one has just inserted goes into that insertion, for people and AI alike: people no longer see a notice that the change was not recorded, and AI no longer asks for approval and writes the chart directly. Accepting leaves the changed chart; rejecting leaves neither the chart nor its data. Existing charts and charts someone else inserted keep the present rule.

  开着修订改自己刚插入的图表（数据或样式），改动并入那次插入，人和 AI 一样：人不再看到“没有记修订”的提示，AI 也不再先问再直接写。接受后留下改过的图表，拒绝后图表和它的数据都没有。改已有的图表、别人插入还没处理的图表，规则不变。

- A horizontal rule inserted or deleted with changes tracked in a Word file is now listed as a change that can be accepted or rejected, alone or with all others, and saved back as Word writes it. Deleting a rule another reviewer inserted keeps their insertion pending under the deletion.

  Word 文件里在修订状态下插入或删除的水平线，现在会列为一条修订，可以单独或全部接受、拒绝，存盘后仍是 Word 的写法。删除别人插入的水平线时，对方的插入仍留在删除之下待决定。

- Tracked moves pair by the range name Word saved them with, so a move keeps both sides even when plain text was later put inside it, and the name is written back on save. A paragraph mark moved with a whole paragraph is decided together with the move. Rejecting an edited move now leaves no empty paragraph behind, and rejecting all changes of an edited move returns the original text.

  修订里的移动按 Word 存下的范围名配对，移入处后来夹进普通文字也仍是一次移动，存盘时沿用原名。整段移动时，段落标记跟着移动一起决定。拒绝被改过的移动不再留下空段，全部拒绝时回到移动前的文字。

- The old table structure revision types and their reader are removed: rows, cells and merges record their changes as node insertions, node deletions and property records.

  去掉旧的表格结构修订类型和读取函数：行、单元格和合并的修订一律记成节点的插入、删除和属性旧值。

- Unused revision code is removed: the old node property revision model and its readers, the table structure revision kinds and the block deletion kind that nothing writes, the unused delete direction helper, display mode capability type and section property revision constant.

  去掉没有调用方的修订代码：旧的节点属性修订模型及读取函数、没有代码写出的表格结构修订种类和块删除种类、没人用的删除方向辅助函数、显示模式能力类型和节属性修订常量。

- Tracked editing, the review pane, accept and reject, AI edits and DOCX import and export now go through one revision control room that reads the sockets extensions register. The review commands are renamed: `decideWordChanges({ verdict, target })` replaces `applyWordRevisionDecision` and `applyWordRevisionDecisionInRange`, and `selectWordChange({ key })` replaces `selectWordRevisionRange`; `target` takes `{ keys }`, `{ from, to }` or `{ all: true }`, and the list and review API are `listWordChanges` and `editor.storage.wordRevision.review`. A decision is one undo step, deciding nothing returns `false` with a notice, and a replacement Word saved as an adjacent deletion and insertion by one author at one time reopens as one change. With tracking on, deleting text across a comment, a bookmark or an editable region leaves its two ends in place, unmarked and unformatted, and once the deletion is accepted they go with the text when nothing is left between them.

  开着修订的编辑、审阅栏、接受与拒绝、AI 编辑和 DOCX 导入导出，统一经修订总控室，由它读取各扩展登记的插座。审阅命令改名：`decideWordChanges({ verdict, target })` 取代 `applyWordRevisionDecision` 与 `applyWordRevisionDecisionInRange`，`selectWordChange({ key })` 取代 `selectWordRevisionRange`；`target` 可写 `{ keys }`、`{ from, to }` 或 `{ all: true }`，列表与审阅接口是 `listWordChanges` 和 `editor.storage.wordRevision.review`。一次决定是一步撤销；一条也决定不了时返回 `false` 并提示；Word 存成同一作者同一时间相邻删除与插入的替换，重开后仍是一条。开着修订删除跨过批注、书签或可编辑区域的文字时，它们的两端留在原处，不加修订标记也不带格式；删除被接受后，两端之间不再有内容时随文字一起去掉。

- With track changes on, objects such as fields can keep a change of themselves inside, document properties change directly with a notice instead of refusing AI edits, updating your own pending change again keeps it as one entry, and inserting references or tables of contents no longer warns about bookmark ends.

  开启修订时，域等对象可以把自身的改动记在内部；文档属性的改动直接生效并提示，不再因此拒绝 AI 编辑；重做自己未决的改动仍算一条；插入引用和目录时不再误提示书签两端。

- Extensions can now name revision marks an object keeps that the review does not list, and accepting or rejecting all changes takes them away, even when the list is empty.

  扩展现在可以声明对象里审阅列表不列出的修订标记；接受或拒绝全部修订时会去掉这些标记，列表为空也照做。

- Tracked changes inside formulas can now be accepted and rejected, two copies of one formula list their changes apart, and an insertion at the start of a formula joins the same person's insertion right before it, as in Word.

  公式里的修订现在可以接受和拒绝；同一公式的两份副本各自列出修订；公式开头的插入与紧挨在前面的同一人的插入合成一条，与 Word 一致。

- Extensions register what tracked changes need to know of their data: a property socket names the key its former value is kept under, `kept` lists keys that hold what a file wrote, and `paragraphMarkFormat` says where paragraphs keep the formatting of their mark. Paragraphs, numbering and the DOCX layer register theirs, and core exports `QUIRE_BLOCK_ID_ATTRIBUTE`.

  扩展自己登记修订需要知道的数据：属性插座写明旧值存在哪个键下，`kept` 列出存文件原样内容的键，`paragraphMarkFormat` 说明段落标记的格式存在哪里。段落、编号和 DOCX 读写层各自登记，core 导出 `QUIRE_BLOCK_ID_ATTRIBUTE`。

- A tracked change at the end of a formula and the same person's change of the same kind right after it are listed and decided as one entry, as Word lists them.

  公式末尾的修订和紧跟其后同一人的同类修订，会作为一条列出和决定，与 Word 一致。

- The contract now describes the six revision sockets an extension can register (content, paragraph marks, properties, tables, shells and objects that keep revisions inside), and lets table commands record which steps a table operation took with `addWordTableEdit`.

  契约包新增扩展可以登记的六个修订插座的类型（内容、段落标记、属性、表格、外壳，以及自己保存内部修订的对象），表格命令可用 `addWordTableEdit` 记下一次表格操作用了哪些步骤。

- With track changes on, inserting a column through a merged cell is recorded: the table's former grid and the merged cell's former span are kept as revisions, listed with the inserted cells of the same edit, and rejecting puts the table back as it was.

  开启修订时，穿过跨列格插入列也会记成修订：表格原来的网格和跨列格原来的跨度作为修订保留，与同一次编辑插入的格列成一条，拒绝后表格恢复原样。

- Track changes can now keep the former properties of tables, rows and cells, such as borders, shading, widths and row heights, so a table socket that registers them gets one change per edit that can be accepted, rejected and undone; a caret in a cell decides the change of its text before the formatting of the table around it.

  修订现在可以记下表格、行和格属性的旧值，如边框、底纹、宽度和行高：表格插座登记这些属性后，每次编辑记成一条修订，可以接受、拒绝和撤销；光标在格里时，先认格中文字的修订，再认外面的表格格式。

- Extensions can declare content that keeps no tracked changes of its own, such as comment text: edits there take effect directly, and marks read from a file stay as they are without being listed or decided.

  扩展可以登记不记修订的内容（如批注正文）：其中的编辑直接生效，文件里原有的修订标记原样保留，不列出也不参与接受或拒绝。

- With track changes on, merging table cells down a column is recorded: the moved text is tracked and each cell keeps its former vertical merge, so the merge can be accepted, rejected and undone; merges and splits that cannot be recorded take effect with a notice saying so.

  开启修订时，纵向合并单元格会记成修订：挪动的文字留痕，每格记下原来的纵向合并，可以接受、拒绝和撤销；不能记录的合并或拆分直接生效，并提示原因。

- Keep the former table properties a row sets apart from its table, such as its borders, in a record of their own, so rejecting a change to the row's own properties leaves them as they are.

  行上另设的表格属性（如边框）的旧值单独记一条，拒绝行自己属性的修订时不再连带改掉它们。

- Track page setup, columns and section breaks: with Track Changes on, each change is listed with what changed, can be accepted or rejected on its own, and is saved to DOCX as Word's own markup. Page setup changes and section breaks tracked in Word files can now be decided too. Header and footer changes, which Word does not track, take effect at once with a notice.

  开启修订时，页面设置、分栏和分节符的改动会列出改了什么，可以单独接受或拒绝，并按 Word 的标记存进 DOCX；Word 文件里已有的这类修订也能处理。页眉页脚的改动 Word 不记修订，会直接生效并提示。

- Rejecting a table or heading inserted at the end of a document or section now leaves it exactly as it was, with no extra empty paragraph, and formatting text inserted together with the table stays part of that insertion.

  拒绝插在文末或节末的表格、标题后，文档与原来完全一样，不再多出一个空段落；和表格一起插入的文字再改格式，仍算在这次插入里。

- Text that one reviewer inserted and another deleted now opens struck through with its formatting, instead of turning the whole paragraph into plain text. Rejecting the deletion brings back the pending insertion, and saving writes both changes. Legacy DOC files keep both changes too. List numbers leave out referenced bullet levels, and levels without a number of their own keep their text, as in Word.

  一位审阅者插入、另一位又删除的文字，现在打开后带删除线并保留格式，不再让整段变成纯文字；拒绝删除后回到待处理的插入，保存时两种修订都写出。旧版 DOC 文件同样保留两种修订。列表编号引用项目符号级别时该处留空，自身没有数字的级别照常显示级别文字，与 Word 一致。

## 0.4.0

## 0.3.3

## 0.3.2

## 0.3.1

## 0.3.0

## 0.2.1

## 0.2.0

## 0.1.0

### Patch Changes

- Unedited Word round trips keep more source detail. Bookmark, comment and permission ranges that sit between blocks, between table cells or between table rows are written back where they stood, and a comment reference that stands apart from its range end is no longer written twice. Revisions keep Word's UTC timestamp (`w16du:dateUtc`), and a paragraph-property revision resolved in the editor is no longer replayed from the source. A list that restarts on its first paragraph keeps its own numbering instance, and a numbered paragraph that leaves its level implicit keeps doing so. Fields wholly inside a hyperlink stay inside it while a table of contents stays outside its entry links. An empty paragraph inside a bordered group is no longer read as a horizontal rule. Symbol runs keep their own font slots, note references use the styles part's reference style, soft and non-breaking hyphens are written back as Word characters, and run content the editor does not model, such as positional tabs and annotation marks, travels through the editor unchanged with its run properties.

  未编辑的 Word 往返保留更多原文细节。位于块之间、表格单元格之间或表格行之间的书签、批注与权限范围写回原处；与范围结束分开的批注引用不再重复写出。修订保留 Word 的 UTC 时间戳（`w16du:dateUtc`），在编辑器中已接受或拒绝的段落属性修订不再从原文写回。在首段就重新编号的列表沿用自己的编号实例，未写级别的编号段落保持不写。完全位于超链接内的域留在超链接内，目录域则留在各条目链接之外。带边框段落组中的空段落不再被识别为水平线。符号 run 保留自己的字体槽，脚注尾注引用使用样式部件中的引用样式，可选连字符与不间断连字符按 Word 字符写回，编辑器不建模的 run 内容（如位置制表符、批注标记）连同 run 属性原样经过编辑器。

## 0.0.3

## 0.0.2
