<div align="center">
  <img src="https://quirekit.com/brand/logo-icon.svg" width="72" alt="QuireKit logo">
  <h1>QuireKit</h1>
  <p><b>An AI-native document editor ecosystem.</b><br>Paged documents, spreadsheets, slides, Markdown and diagrams to embed in your own product, with AI agents that read and edit through the editor.</p>
  <p><a href="https://quirekit.com">Website</a> &nbsp;·&nbsp; <a href="https://app.quirekit.com">Try it online</a> &nbsp;·&nbsp; <a href="https://docs.quirekit.com/en/">Documentation</a> &nbsp;·&nbsp; <a href="https://quirekit.github.io/docx-bench/en/">DOCX benchmark</a> &nbsp;·&nbsp; English &nbsp;·&nbsp; <a href="README.zh-CN.md">简体中文</a></p>
  <a href="https://github.com/quirekit/quirekit/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/quirekit/quirekit/ci.yml?branch=main&label=CI&style=flat-square&labelColor=27324d" alt="CI"></a>
  <a href="https://www.npmjs.com/package/@quirekit/core"><img src="https://img.shields.io/npm/v/@quirekit/core?label=npm&color=4b67f2&style=flat-square&labelColor=27324d" alt="npm version"></a>
  <a href="#licensing"><img src="https://img.shields.io/badge/license-MIT%20core-4b67f2?style=flat-square&labelColor=27324d" alt="MIT core"></a>
  <a href=".nvmrc"><img src="https://img.shields.io/badge/Node-22-4b67f2?style=flat-square&labelColor=27324d" alt="Node 22"></a>
  <a href="#ai-native"><img src="https://img.shields.io/badge/AI-native-4b67f2?style=flat-square&labelColor=27324d" alt="AI-native"></a>
  <br>
  <a href="#the-ecosystem"><img src="https://img.shields.io/badge/UI-Vue%20%7C%20React%20%7C%20GPUI-4b67f2?style=flat-square&labelColor=27324d" alt="Vue, React and GPUI"></a>
  <a href="#the-ecosystem"><img src="https://img.shields.io/badge/renders%20to-Canvas%20%7C%20SVG-4b67f2?style=flat-square&labelColor=27324d" alt="Canvas and SVG"></a>
  <a href="https://docs.quirekit.com/en/"><img src="https://img.shields.io/badge/docs-online-4b67f2?style=flat-square&labelColor=27324d" alt="Documentation"></a>
  <a href="https://docs.quirekit.com/en/llms.txt"><img src="https://img.shields.io/badge/AI-llms.txt-4b67f2?style=flat-square&labelColor=27324d" alt="llms.txt"></a>
  <a href="https://x.com/quirekit"><img src="https://img.shields.io/badge/X-%40quirekit-4b67f2?style=flat-square&labelColor=27324d" alt="X"></a>
</div>

<br>

**Versioning:** released continuously under semantic versioning, every release with English and Chinese release notes. See [Releases](https://github.com/quirekit/quirekit/releases).

## AI-native

AI is designed into the editors rather than bolted on as a chat box.

- **One model interface for every editor.** The AI core owns what the model sees and can do: a document reading view, a document editing tool, block-id targeting and its error wording. Each editor only declares its own facts and the commands an agent may run, so a new feature becomes usable by agents without new prompts.
- **Edits go through commands and wait for review.** An agent changes the document with the same commands a person uses, and every change is shown for review before it takes effect.
- **Bring your own model.** The host application connects the model; QuireKit ships no hosted AI service.
- **Built-in assistants.** MD Editor and PPTX Editor include AI assistants, the chat workspace is reusable, and Incremark renders streaming AI Markdown without re-rendering the whole message.

## The Ecosystem

| Layer | What it includes |
| --- | --- |
| **AI** | AI contract and runtime, chat workspace, assistants in MD Editor and PPTX Editor |
| **Ready-made editors** | Classic Docx, Block Editor, MD Editor, Quire Mind, PPTX Editor, QuireKit Sheets, PDF Editor, OFD Editor |
| **Content editors** | Formulas, flowcharts, whiteboards, text diagrams (Mermaid, PlantUML, Graphviz), charts and data views, embeddable in documents |
| **Engine** | Editor core with ProseMirror semantics and Tiptap-style extensions, a paged layout engine drawing to Canvas and SVG, a standalone IME engine |
| **Collaboration and storage** | Server-ordered real-time collaboration and edit history; one file interface for local, WebDAV and S3 storage |
| **Formats** | DOCX, legacy DOC, XLSX, PPTX, OFD and XMind; native PDF export |
| **Markdown** | MSFE source-first editing framework, Incremark streaming renderer |
| **UI** | QuireKit Design for Vue and React; the [GPUI component library](https://github.com/quirekit/quirekit-ui-rs) for Rust |
| **Native** | A native desktop editor in Rust and GPUI, in development |

### Engine

- **Its own layout engine.** Line breaking, pagination, caret and selection are computed by the engine. Canvas and SVG draw the same layout result, so the pages on screen are the pages you print and export.
- **ProseMirror semantics, Tiptap-style extensions.** Documents, transactions, commands, history, input rules and collaboration keep ProseMirror semantics on a vendored core, and extensions are written the Tiptap way.
- **A standalone input engine for Chinese.** `@quirekit/ime` handles IME composition the same way for Canvas, SVG and DOM views.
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
