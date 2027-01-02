# @quirekit/lezer-markdown

## 0.5.4

## 0.5.3

## 0.5.2

## 0.5.1

## 0.5.0

## 0.4.0

### Patch Changes

- Editing Markdown now always gives the same structure as opening the document again: breaking a table's delimiter row returns its rows to the paragraph above, and front matter is recognized as soon as its first line starts the document. A term and its description no longer join across separate quotes.

  编辑 Markdown 时的结构现在与重新打开文档完全一致：破坏表格分隔行后，表格文字会回到上方段落；文档属性区的首行移到文首后立即识别。定义列表的词条和说明不再跨引用块相连。

- Markdown headings may have a tab after `#`, and a table delimiter row may end with spaces, following CommonMark and GitHub.

  Markdown 标题的 `#` 后面可以是制表符，表格分隔行末尾可以有空格，与 CommonMark 和 GitHub 一致。

## 0.3.3

## 0.3.2

## 0.3.1

## 0.3.0

## 0.2.1

## 0.2.0

## 0.1.0

## 0.0.3

## 0.0.2

### Patch Changes

- Incremental parsing now reuses unchanged groups of blocks whole and no longer reparses paragraphs with links when link definitions did not change, so parsing a keystroke costs about the same in a 3,000,000-character document as in a 100,000-character one.

  增量解析现在整组复用未变的块；链接定义没变时，带链接的段落也不再重复解析。300 万字文档中单次按键的解析开销与 10 万字基本相同。
