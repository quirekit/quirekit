# QuireKit

[English](README.md) | 简体中文

[![npm](https://img.shields.io/npm/v/@quirekit/core?label=npm&color=4b67f2)](https://www.npmjs.com/package/@quirekit/core) [![核心 MIT](https://img.shields.io/badge/%E6%A0%B8%E5%BF%83-MIT-4b67f2)](#许可) [![在线使用](https://img.shields.io/badge/%E5%9C%A8%E7%BA%BF%E4%BD%BF%E7%94%A8-app.quirekit.com-4b67f2)](https://app.quirekit.com) [![DOCX 兼容性实测](https://img.shields.io/badge/DOCX-%E5%85%BC%E5%AE%B9%E6%80%A7%E5%AE%9E%E6%B5%8B-4b67f2)](https://quirekit.github.io/docx-bench/) [![X](https://img.shields.io/badge/X-%40quirekit-4b67f2)](https://x.com/quirekit)

**自研排版引擎、Canvas 与 SVG 双后端绘制的文档编辑器框架，以及开箱即用的 DOCX、电子表格、PPTX、OFD 与 Markdown 网页编辑器。**

[官网](https://quirekit.com) · [在线使用](https://app.quirekit.com) · [开发文档](https://docs.quirekit.com/) · [DOCX 兼容性实测](https://quirekit.github.io/docx-bench/) · [流式 Markdown（Incremark）](https://markdown.quirekit.com/) · [源码优先 Markdown（MSFE）](https://msfe.quirekit.com/) · [OFD](https://ofd.quirekit.com/) · [文本绘图](https://text-diagram.quirekit.com/) · [X (@quirekit)](https://x.com/quirekit)

**版本：** 按语义化版本持续发布，每个版本附中英文更新说明，见 [Releases](https://github.com/quirekit/quirekit/releases)。

QuireKit 由两大板块组成，权重相同：用来构建自有编辑器的编辑器框架，以及可直接嵌入使用的成品编辑器。

### 编辑器框架

- **自研排版引擎**：断行、分页、光标与选区都由引擎计算，Canvas 与 SVG 绘制同一份排版结果，屏幕上的分页就是打印与导出的分页。
- **保留 ProseMirror 语义，Tiptap 式扩展**：文档、事务、命令、历史、输入规则与协同沿用 ProseMirror 语义（内置维护的 ProseMirror 内核），扩展按 Tiptap 的方式编写。
- **独立的中文输入引擎**：`@quirekit/ime` 统一处理输入法组字，Canvas、SVG 与 DOM 视图共用同一套逻辑。
- **MIT 基础组件**：协同、AI 运行时、组件库、公式、流程图、思维导图、白板与文本绘图均为 MIT。
- **纯前端**：排版在浏览器内完成，不需要排版服务器。

### 成品编辑器

| 编辑器 | 能做什么 |
| --- | --- |
| **Classic Docx** | 打开并编辑 DOCX 与旧版 `.doc`，保存为 DOCX，导出 PDF 与 OFD，支持审阅修订与批注。 |
| **QuireKit Sheets** | 在浏览器编辑 XLSX：公式、筛选、图表与数据透视表，可导出 PDF、OFD 与 Word。 |
| **PPTX Editor** | 打开、编辑、放映并保存 PPTX；AI 助手按大纲逐页生成演示文稿。 |
| **OFD Editor** | 打开 OFD 原件，修改内容、填写模板、查看签章，按原版式打印或导出 PDF 与 Word。 |
| **MD Editor** | 所见即所得编辑 Markdown，保存的仍是 Markdown 原文；带批注与 AI 助手。 |
| **Incremark** | 增量渲染 AI 流式输出的 Markdown，提供 Vue 3 与 React 19 组件。 |
| **Block Editor** | 文字、代码、表格与图形按块组合，连续排版。 |

MD Editor、Incremark 与 Block Editor 为 MIT；Classic Docx 的 Word 能力、QuireKit Sheets、PPTX Editor 与 OFD Editor 为商业组件，遵循 **免费开发，上线授权**（见[许可](#许可)）。

普通用户可直接打开 [app.quirekit.com](https://app.quirekit.com) 使用这些编辑器：免注册，文件留在本机。公开实测 [DOCX 兼容性对比](https://quirekit.github.io/docx-bench/) 用同一批 DOCX 文件比较各款编辑器的表现，每项结果都附截图与原因。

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

QuireKit 另有单独授权的商业组件（`lit-docx` 的 DOCX 读写与往返、Word 文档能力栈、PPTX、电子表格与 OFD 编辑器、PDF 与 OFD 导出、模板库、Classic AI 助手与协同服务等），不在本仓库中，遵循 **免费开发，上线授权**：安装即可使用全部功能，不限时间。未设置授权码时，界面角落与导出文件带「QuireKit 开发版」标识；上线生产需购买授权，设置授权码后标识去除。教育、公益与非商业开源项目可申请免费授权码。

## 开发

需要 Node 22 与 pnpm 10。

```bash
pnpm install
pnpm build
pnpm test
```

## 贡献

见 [CONTRIBUTING.md](CONTRIBUTING.md)。所有贡献都需要同意 [CLA](CLA.md)。
