# QuireKit

[English](README.md) | 简体中文

**Canvas 优先、兼容 Tiptap 的 Web 文档编辑器框架与开放核心办公文档平台（Word/DOCX、PPTX、Excel、Markdown、OFD）。**

[官网](https://quirekit.com) · [开发文档](https://docs.quirekit.com/) · [在线体验](https://quirekit.com/#try-classic) · [流式 Markdown（Incremark）](https://markdown.quirekit.com/) · [源码优先 Markdown（MSFE）](https://msfe.quirekit.com/) · [OFD](https://ofd.quirekit.com/) · [文本绘图](https://text-diagram.quirekit.com/) · [X (@quirekit)](https://x.com/quirekit)

QuireKit 是一套基于 vendored ProseMirror 内核与 CodeMirror 6 构建的开放核心（Open-Core）TypeScript 文档与办公编辑平台。你既可以自由使用 MIT 开源包构建支持真实分页的 Canvas/SVG 文档编辑器、块式文档编辑器、源码优先 Markdown（**MSFE**）、AI 流式 Markdown（**Incremark**）、**Quire Render**（Canvas 2D/SVG 统一渲染引擎）、**无框架 LaTeX/OMML 公式转换**、**文本绘图**与 **OFD 创作库**，也可以搭配 QuireKit 商业办公组件获得 **Word/DOCX**、**Web PPTX 演示文稿**、**Excel 电子表格**、**PDF/OFD 导出**与 **AI 助手**能力。

> **状态：alpha。** 包以 `0.x` 预发布版本发布，1.0 之前 API 可能变化。

## 核心特点

- **一套 ProseMirror 内核，多种视图模式**：文档模型、事务、命令、历史与兼容 Tiptap 的扩展层可在 Canvas 2D、SVG、Retained HTML（Block Editor）与原生 DOM 视图间共享。
- **真实分页与统一渲染（Quire Render）**：分页排版与渲染核心均以 MIT 开源（`@quirekit/layout`、`@quirekit/view-engine`、`@quirekit/renderer`），通过中立的 Quire Display List 驱动多端渲染。
- **源码优先 Markdown 编辑器（MSFE）**：基于 CodeMirror 实现所见即所得实时预览，Markdown 源码始终是唯一权威，兼顾文档阅读与 AI 工作流。
- **增量流式 Markdown 阅读引擎（Incremark）**：基于 Lezer 的增量解析，为 Vue 3 与 React 19 提供不闪烁、支持后置脚注与自定义组件的 AI 流式渲染。
- **可独立消费的 MIT 基础组件**：Headless 数学公式编辑器与 LaTeX/Word OMML 双向转换、Mermaid/PlantUML/Graphviz 文本绘图、安全 HTML 沙箱、浏览器/Node 独立 OFD 写入库、本地拼写检查与共享 UI 组件。

## 文档站与在线体验

| 产品 / 生态 | 中文文档 | 英文文档 | 解决的问题 |
| --- | --- | --- | --- |
| **QuireKit Core & Classic** | [docs.quirekit.com](https://docs.quirekit.com/) | [docs.quirekit.com/en](https://docs.quirekit.com/en/) | 兼容 Tiptap 的编辑内核、Canvas/SVG 真实分页、Classic 与 Block 编辑器 |
| **Incremark（流式 Markdown）** | [markdown.quirekit.com](https://markdown.quirekit.com/) | [markdown.quirekit.com/en](https://markdown.quirekit.com/en/) | 面向 Vue 3 与 React 19 的增量 AI 流式 Markdown 阅读组件 |
| **MSFE & MD Editor** | [msfe.quirekit.com](https://msfe.quirekit.com/) | [msfe.quirekit.com/en](https://msfe.quirekit.com/en/) | 基于 CodeMirror 的源码优先实时预览 Markdown 编辑器框架 |
| **OFD 创作与编辑** | [ofd.quirekit.com](https://ofd.quirekit.com/) | [ofd.quirekit.com/en](https://ofd.quirekit.com/en/) | 浏览器与 Node 独立的 OFD 生成、原件保留与验签能力 |
| **文本绘图（Text Diagram）** | [text-diagram.quirekit.com](https://text-diagram.quirekit.com/) | [text-diagram.quirekit.com/en](https://text-diagram.quirekit.com/en/) | Mermaid、PlantUML 与 Graphviz DOT 统一源码绘图 |
| **lit-docx（商业 DOCX）** | [lit-docx.quirekit.com](https://lit-docx.quirekit.com/) | [lit-docx.quirekit.com/en](https://lit-docx.quirekit.com/en/) | 高保真 DOCX 解析、生成与往返保留 |

## 快速安装

```bash
# AI 流式 Markdown 阅读组件（React / Vue）
npm install @quirekit/incremark-react
npm install @quirekit/incremark

# 源码优先实时预览 Markdown 编辑器（CodeMirror 6）
npm install @quirekit/msfe-core @quirekit/msfe-starter-kit

# 兼容 Tiptap 的 ProseMirror 编辑内核
npm install @quirekit/core @quirekit/starter-kit @quirekit/dom-view

# Headless 数学公式编辑器与 LaTeX <-> Word OMML 转换
npm install @quirekit/math @quirekit/math-omml

# 浏览器与 Node.js 独立 OFD 创作库
npm install @quirekit/ofd

# 浏览器与 Node.js 独立 .doc 读取、转 .docx 与本地加密 DOCX 解密库
npm install @quirekit/lit-doc
```

## 包目录

| 方向 | 核心 MIT 包 |
| --- | --- |
| **编辑内核与视图** | `@quirekit/core`、`@quirekit/starter-kit`、`@quirekit/extension-*`、`@quirekit/pm-*`、`@quirekit/view`、`@quirekit/dom-view`、`@quirekit/renderer`、`@quirekit/layout` |
| **编辑器产品壳** | `@quirekit/classic-editor`、`@quirekit/block-editor`、`@quirekit/md-editor` |
| **Markdown 源码编辑器（MSFE）** | `@quirekit/msfe-core`、`@quirekit/msfe-vue`、`@quirekit/msfe-react`、`@quirekit/msfe-starter-kit`、`@quirekit/msfe-collaboration` |
| **流式 Markdown（Incremark）** | `@quirekit/incremark-core`、`@quirekit/incremark`、`@quirekit/incremark-react` |
| **公式与 OMML** | `@quirekit/math`、`@quirekit/math-ui`、`@quirekit/math-omml`、`@quirekit/math-mathjax` |
| **图表、数据与沙箱** | `@quirekit/text-diagram`、`@quirekit/flowchart`、`@quirekit/mind-map`、`@quirekit/whiteboard`、`@quirekit/chart`、`@quirekit/data-view`、`@quirekit/html-sandbox` |
| **文档格式与校对** | `@quirekit/lit-doc`、`@quirekit/ofd`、`@quirekit/ocr`、`@quirekit/proofing-harper`、`@quirekit/proofing-hunspell`、`@quirekit/field-formula` |
| **UI 与代码编辑** | `@quirekit/ui`、`@quirekit/unocss-preset`、`@quirekit/cm-*`、`@quirekit/lezer-markdown` |

README 标注为内部包的，是上面这些包的依赖，不承诺 API 稳定。

## 许可

本仓库的所有包均为 **MIT**，可自由用于任何项目（含闭源商业产品），包括编辑内核、Canvas/SVG 排版引擎与视图（Quire Render）、Classic 与 Block 编辑器外壳、MSFE、MD Editor、Incremark、图形与公式编辑器、LaTeX/OMML 转换、OFD 创作库、多维表格和 UI。以各包内的 `LICENSE.md` 为准。

vendored 的 ProseMirror、CodeMirror 与 Lezer 包保留上游许可文件，第三方声明随每个包的 `THIRD_PARTY_NOTICES.md` 分发。

QuireKit 另有单独授权的商业办公组件（`lit-docx` 的 DOCX 读写与往返、Word 文档能力栈、Web PPTX 演示文稿编辑器、Web Excel 电子表格编辑器、PDF 与 OFD 导出、模板库、AI 助手与协同服务等），不在本仓库中。开发与评估免费且不限时间与功能；生产环境需要授权码，教育、公益与 OSI 开源项目可申请免费授权码。

## 开发

需要 Node 22 与 pnpm 10。

```bash
pnpm install
pnpm build
pnpm test
```

## 贡献

见 [CONTRIBUTING.md](CONTRIBUTING.md)。所有贡献都需要同意 [CLA](CLA.md)。
