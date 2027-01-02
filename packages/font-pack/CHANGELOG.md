# @quirekit/font-pack

## 0.5.4

## 0.5.3

## 0.5.2

## 0.5.1

## 0.5.0

### Patch Changes

- Use WOFF2 for the Noto Sans SC and Noto Serif SC web subsets. The same weights and Unicode ranges are available without shipping the duplicate legacy WOFF files. Browsers need WOFF2 support for these families.

  思源黑体与思源宋体的简体中文网页分片只加载 WOFF2，保留原有字重和字符范围，避免同时打包旧版 WOFF 文件。使用这两套字体的浏览器需要支持 WOFF2。

## 0.4.0

### Patch Changes

- FangSong text in a PDF now fills characters missing from its embedded subset with Zhuque Fangsong instead of a Song face, both in the edit box and in the saved file. The font pack publishes a complete Zhuque Fangsong face joined from its web chunks, along with the FangSong names it may replace.

  PDF 中的仿宋文字缺字时，编辑框和保存结果都改用朱雀仿宋补字，不再混入宋体。字体包新增由网页分片合并出的完整朱雀仿宋字体及其可替代的仿宋字体名。

## 0.3.3

### Patch Changes

- Expose complete DejaVu Sans regular and bold TrueType files for on-demand local PDF text shaping.

  提供完整的 DejaVu Sans 常规与粗体 TrueType 字体，供 PDF 在本地塑形时按需加载。

- Expose the approved portable PDF font substitutions so native editing and export can share the same family mappings.

  公开便携 PDF 字体的已确认替代关系，让原文编辑与 PDF 导出共用字族映射。

## 0.3.2

## 0.3.1

## 0.3.0

## 0.2.1

## 0.2.0

## 0.1.0

## 0.0.3

## 0.0.2
