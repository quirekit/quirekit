# @quirekit/text-diagram

English | [简体中文](https://github.com/quirekit/quirekit/blob/main/packages/text-diagram/README.zh-CN.md)

[Documentation](https://text-diagram.quirekit.com/en/) · [Live Playground](https://text-diagram.quirekit.com/en/playground) · [QuireKit](https://quirekit.com) · [GitHub](https://github.com/quirekit/quirekit)

Unified text-to-diagram document model for **Mermaid**, **PlantUML**, and **Graphviz DOT** in TypeScript. Manages versioned diagram sources, Markdown code fences, validation, and preview metadata across editors and standalone apps.

## Installation

```bash
npm install @quirekit/text-diagram
```

## Usage

This wraps Mermaid source in a Markdown code fence for storage in a Markdown document.

```ts
import { textDiagramMarkdown } from '@quirekit/text-diagram'

const markdown = textDiagramMarkdown('mermaid', 'graph TD\n  A[Start] --> B[Finish]')
console.log(markdown)
```

## Things to know

- This package stores and validates diagram data. Pair it with `@quirekit/text-diagram-editor` for interactive source editing and live preview rendering.

## Related documentation

- [Text Diagram Documentation & Playground](https://text-diagram.quirekit.com/en/)
- [Text diagram editor (`@quirekit/text-diagram-editor`)](https://github.com/quirekit/quirekit/tree/main/packages/text-diagram-editor)

## License

MIT. See [LICENSE.md](https://github.com/quirekit/quirekit/blob/main/packages/text-diagram/LICENSE.md) and [THIRD_PARTY_NOTICES.md](https://github.com/quirekit/quirekit/blob/main/packages/text-diagram/THIRD_PARTY_NOTICES.md).
