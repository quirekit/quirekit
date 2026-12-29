# @quirekit/math-omml

[English](./README.md) | 简体中文

在 LaTeX 公式与 Word 的 OMML 之间转换（DOCX 中公式的存储格式），输出形态与 Word 自身的 LaTeX
输入一致，因此在 Word 中打开即是原生、可继续编辑的公式。不依赖编辑器、DOM 或 DOCX 库，
可在浏览器与 Node 中使用。

只转换公式本身；整篇 LaTeX 文档到 DOCX 的转换不在本包范围内。

```ts
import { latexToOmml } from "@quirekit/math-omml";

const result = latexToOmml("x=\\frac{-b\\pm\\sqrt{b^2-4ac}}{2a}", { display: true });
if (result.ok) {
  result.xml;    // <m:oMathPara xmlns:m="…">…</m:oMathPara>，可放入 w:p
  result.losses; // Word 无法表达而被近似的写法，如 "negative-space"
} else {
  result.diagnostic; // 不受支持的源码及其位置；不会产生部分结果
}
```

- `latexToOmml(latex, { display })`：返回 XML 字符串、preserve-order 元素与损失清单。
- `decodeOmml(element)`：把任何 Word 公式读成 LaTeX。LaTeX 表达不了的细节（颜色、字号、书签、修订、
  间距设置等）不进入结果，图片等内容写成 `\qkobject{…}`；请保留原公式，用 `updateOmml` 写回修改。
- `updateOmml(element, latex, { display })`：把修改后的 LaTeX 合并进原公式。未改动的部分保持原样，
  新内容沿用相邻文字的格式；`detailed` 表示结果是否含有 LaTeX 之外的信息。
- `ommlToLatex(element)`：严格转换。只有 LaTeX 单独就能还原同一公式时才成功，否则返回中文原因，
  供不保存原公式的调用方使用。
- `encodeMathOmml(document, display)`：从 `@quirekit/math` 解析结果编码。
- `serializeOmml(element, { namespaces })`：序列化 preserve-order 元素。
- `ommlToMathML(element)`：展示用转换，结构与 LaTeX 排版一致，并画出颜色、底色、删除线、局部字号和
  固定大小的括号；图片等内容画为方框并在 `approximations` 中列出。
- `ommlAppearance(element)`：公式的基准字号，以及是否带有需要 `ommlToMathML` 才能画出的格式。
- `canonicalOmml` / `sameOmml` / `ommlFingerprint`：语义比较与内容指纹，忽略 Word 重新保存时的
  常态格式、run 拆分与等于默认值的属性。

支持的 LaTeX 语法见 `@quirekit/math`。

## 许可

[MIT](./LICENSE.md)
