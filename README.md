# QuireKit

English | [简体中文](README.zh-CN.md)

[![npm](https://img.shields.io/npm/v/@quirekit/core?label=npm&color=4b67f2)](https://www.npmjs.com/package/@quirekit/core) [![License: MIT core](https://img.shields.io/badge/core-MIT-4b67f2)](#licensing) [![Try online](https://img.shields.io/badge/try-app.quirekit.com-4b67f2)](https://app.quirekit.com) [![DOCX benchmark](https://img.shields.io/badge/DOCX-public%20benchmark-4b67f2)](https://quirekit.github.io/docx-bench/en/) [![X](https://img.shields.io/badge/X-%40quirekit-4b67f2)](https://x.com/quirekit)

**A document editor framework with its own layout engine that draws to Canvas and SVG, plus ready-made web editors for DOCX, spreadsheets, PPTX, OFD and Markdown.**

[Website](https://quirekit.com) · [Try It Online](https://app.quirekit.com) · [Documentation](https://docs.quirekit.com/en/) · [DOCX Compatibility Benchmark](https://quirekit.github.io/docx-bench/) · [Streaming Markdown (Incremark)](https://markdown.quirekit.com/en/) · [Source-First Markdown (MSFE)](https://msfe.quirekit.com/en/) · [OFD](https://ofd.quirekit.com/en/) · [Text Diagrams](https://text-diagram.quirekit.com/en/) · [X (@quirekit)](https://x.com/quirekit)

**Versioning:** released continuously under semantic versioning, every release with English and Chinese release notes. See [Releases](https://github.com/quirekit/quirekit/releases).

QuireKit has two parts of equal weight: an editor framework for building your own editors, and ready-made editors you can embed as they are.

### Editor framework

- **Its own layout engine.** Line breaking, pagination, caret and selection are computed by the engine. Canvas and SVG draw the same layout result, so the pages on screen are the pages you print and export.
- **ProseMirror semantics, Tiptap-style extensions.** Documents, transactions, commands, history, input rules and collaboration keep ProseMirror semantics on a vendored core, and extensions are written the Tiptap way.
- **A standalone input engine for Chinese.** `@quirekit/ime` handles IME composition the same way for Canvas, SVG and DOM views.
- **MIT building blocks.** Collaboration, the AI runtime, the UI component library, formulas, flowcharts, mind maps, whiteboards and text diagrams are all MIT.
- **Front end only.** Layout runs in the browser; no layout server is required.

### Ready-made editors

| Editor | What it does |
| --- | --- |
| **Classic Docx** | Opens and edits DOCX and legacy `.doc` files, saves DOCX, exports PDF and OFD, and reviews documents with tracked changes and comments. |
| **QuireKit Sheets** | Edits XLSX in the browser with formulas, filters, charts and pivot tables; exports PDF, OFD and Word. |
| **PPTX Editor** | Opens, edits, presents and saves PPTX; its AI assistant builds decks slide by slide from an outline. |
| **OFD Editor** | Opens original OFD files to edit content, fill templates and inspect seals, then prints or exports PDF and Word in the original layout. |
| **MD Editor** | Edits Markdown visually while still saving the original Markdown, with comments and an AI assistant. |
| **Incremark** | Renders streaming AI Markdown incrementally in Vue 3 and React 19. |
| **Block Editor** | Combines text, code, tables and diagrams as blocks in a continuous layout. |

MD Editor, Incremark and Block Editor are MIT. Classic Docx's Word features, QuireKit Sheets, PPTX Editor and OFD Editor are commercial and follow **free to develop, license to ship** (see [Licensing](#licensing)).

Anyone can use these editors directly at [app.quirekit.com](https://app.quirekit.com): no sign-up, and files stay on your own machine. The public [DOCX compatibility benchmark](https://quirekit.github.io/docx-bench/) compares how different editors handle the same DOCX files, with a screenshot and the reason behind every result.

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

QuireKit also offers separately licensed commercial components (DOCX import/export via `lit-docx`, the Word document feature stack, the PPTX, spreadsheet and OFD editors, PDF/OFD export, templates, the Classic AI assistant, and collaboration services). They are not part of this repository and follow **free to develop, license to ship**: install them and every feature works, with no time limit. Without a license key, the interface corner and exported files carry a "QuireKit Developer Edition" mark; production use requires a purchased license, and setting the license key removes the mark. Education, non-profit and non-commercial open-source projects can apply for a free license key.

## Development

Requires Node 22 and pnpm 10.

```bash
pnpm install
pnpm build
pnpm test
```

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). All contributions require accepting the [CLA](CLA.md).
