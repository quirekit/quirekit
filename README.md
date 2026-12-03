# QuireKit

English | [简体中文](README.zh-CN.md)

**Canvas-first, Tiptap-compatible document editor framework & open-core web office platform (Word/DOCX, PPTX, Excel, Markdown, OFD).**

[Website](https://quirekit.com) · [Documentation](https://docs.quirekit.com/en/) · [Live Demos](https://quirekit.com/#try-classic) · [Streaming Markdown (Incremark)](https://markdown.quirekit.com/en/) · [Source-First Markdown (MSFE)](https://msfe.quirekit.com/en/) · [OFD](https://ofd.quirekit.com/en/) · [Text Diagrams](https://text-diagram.quirekit.com/en/) · [X (@quirekit)](https://x.com/quirekit)

QuireKit is an open-core family of TypeScript document and office editing packages built on a vendored ProseMirror core and CodeMirror 6. Use the MIT packages for real paginated Canvas/SVG documents, block documents, source-first Markdown (**MSFE**), streaming AI Markdown (**Incremark**), **Quire Render** (Canvas 2D / SVG display list engine), **headless LaTeX/OMML math**, **text diagrams**, and **OFD authoring** — or pair them with QuireKit's commercial office suite for **Word/DOCX**, **Web PPTX**, **Excel/Spreadsheets**, **PDF/OFD export**, and **AI assistants**.

> **Status: alpha.** Packages are published as `0.x` pre-releases. APIs may change between
> versions until 1.0.

## Why QuireKit

- **Multiple views on one ProseMirror core**: Share documents, transactions, commands, history, and Tiptap-compatible extensions across Canvas 2D, SVG, retained HTML (Block Editor), and native DOM views.
- **Real pagination & unified rendering**: Layout and pagination live in dedicated MIT packages (`@quirekit/layout`, `@quirekit/view-engine`, `@quirekit/renderer`) backed by neutral Quire Display Lists.
- **Source-first Markdown (MSFE)**: CodeMirror-based live preview editing where raw Markdown text remains the single source of truth — ideal for docs, notes, and AI workflows.
- **Incremental streaming Markdown (Incremark)**: Lezer-powered incremental parsing for Vue 3 and React 19 that renders streaming LLM output smoothly without full-document flicker.
- **Standalone building blocks**: Formula editor + LaTeX/Word OMML converter, Mermaid/PlantUML/Graphviz text diagrams, sandboxed HTML preview, OFD authoring, browser proofing, and UI primitives — all usable independently under MIT.

## Documentation & Live Playgrounds

| Product / Ecosystem | Documentation (EN) | Documentation (中文) | What it solves |
| --- | --- | --- | --- |
| **QuireKit Core & Classic** | [docs.quirekit.com/en](https://docs.quirekit.com/en/) | [docs.quirekit.com](https://docs.quirekit.com/) | Tiptap-compatible ProseMirror core, Canvas/SVG pagination, Classic & Block editors |
| **Incremark (Streaming Markdown)** | [markdown.quirekit.com/en](https://markdown.quirekit.com/en/) | [markdown.quirekit.com](https://markdown.quirekit.com/) | Incremental Markdown reader for Vue 3 & React 19 AI streaming responses |
| **MSFE & MD Editor** | [msfe.quirekit.com/en](https://msfe.quirekit.com/en/) | [msfe.quirekit.com](https://msfe.quirekit.com/) | Source-first live Markdown editor framework built on CodeMirror |
| **OFD Authoring & Editor** | [ofd.quirekit.com/en](https://ofd.quirekit.com/en/) | [ofd.quirekit.com](https://ofd.quirekit.com/) | Standalone browser/Node OFD authoring, reading, and verification |
| **Text Diagrams** | [text-diagram.quirekit.com/en](https://text-diagram.quirekit.com/en/) | [text-diagram.quirekit.com](https://text-diagram.quirekit.com/) | Unified Mermaid, PlantUML, and Graphviz DOT diagram documents |
| **lit-docx (Commercial DOCX)** | [lit-docx.quirekit.com/en](https://lit-docx.quirekit.com/en/) | [lit-docx.quirekit.com](https://lit-docx.quirekit.com/) | High-fidelity DOCX parsing, generation, and round-trip preservation |

## Quick Install

```bash
# Streaming Markdown reader for LLM apps (React / Vue)
npm install @quirekit/incremark-react
npm install @quirekit/incremark

# Source-first live Markdown editor (CodeMirror 6)
npm install @quirekit/msfe-core @quirekit/msfe-starter-kit

# Tiptap-compatible ProseMirror editor core
npm install @quirekit/core @quirekit/starter-kit @quirekit/dom-view

# Headless math editor & LaTeX <-> Word OMML converter
npm install @quirekit/math @quirekit/math-omml

# Standalone browser & Node.js OFD authoring library
npm install @quirekit/ofd

# Standalone browser & Node.js legacy .doc to .docx converter & encrypted DOCX decryptor
npm install @quirekit/lit-doc
```

## Packages

| Area | Key MIT Packages |
| --- | --- |
| **Editor core & views** | `@quirekit/core`, `@quirekit/starter-kit`, `@quirekit/extension-*`, `@quirekit/pm-*`, `@quirekit/view`, `@quirekit/dom-view`, `@quirekit/renderer`, `@quirekit/layout` |
| **Editor product shells** | `@quirekit/classic-editor`, `@quirekit/block-editor`, `@quirekit/md-editor` |
| **Markdown source editor (MSFE)** | `@quirekit/msfe-core`, `@quirekit/msfe-vue`, `@quirekit/msfe-react`, `@quirekit/msfe-starter-kit`, `@quirekit/msfe-collaboration` |
| **Streaming Markdown (Incremark)** | `@quirekit/incremark-core`, `@quirekit/incremark`, `@quirekit/incremark-react` |
| **Formulas & OMML** | `@quirekit/math`, `@quirekit/math-ui`, `@quirekit/math-omml`, `@quirekit/math-mathjax` |
| **Diagrams, data & sandbox** | `@quirekit/text-diagram`, `@quirekit/flowchart`, `@quirekit/mind-map`, `@quirekit/whiteboard`, `@quirekit/chart`, `@quirekit/data-view`, `@quirekit/html-sandbox` |
| **Document formats & proofing** | `@quirekit/lit-doc`, `@quirekit/ofd`, `@quirekit/ocr`, `@quirekit/proofing-harper`, `@quirekit/proofing-hunspell`, `@quirekit/field-formula` |
| **UI & code editing** | `@quirekit/ui`, `@quirekit/unocss-preset`, `@quirekit/cm-*`, `@quirekit/lezer-markdown` |

Packages whose README marks them as internal are dependencies of the packages above and carry
no API guarantee.

## Licensing

Every package in this repository is **MIT** and free for any project — including closed-source commercial applications. This includes the editor core, the Canvas/SVG layout engine and views (Quire Render), the Classic and Block editor shells, MSFE, MD Editor, Incremark, the diagram and formula editors, LaTeX/OMML conversion, OFD authoring, data views, and UI. Each package's `LICENSE.md` is authoritative.

Vendored ProseMirror, CodeMirror, and Lezer packages keep their upstream license files, and
third-party notices ship with every package in `THIRD_PARTY_NOTICES.md`.

QuireKit also offers separately licensed commercial office components (DOCX import/export via `lit-docx`, Word document compatibility features, Web PPTX presentation editor, Web Excel / spreadsheet editor, PDF/OFD export, templates, AI assistants, and collaboration services). Development and evaluation are free with no time limit; production use requires a license key, with free keys available for education, non-profits, and OSI-licensed open-source projects. They are not part of this repository.

## Development

Requires Node 22 and pnpm 10.

```bash
pnpm install
pnpm build
pnpm test
```

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). All contributions require accepting the [CLA](CLA.md).
