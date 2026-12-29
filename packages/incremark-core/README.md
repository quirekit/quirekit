# @quirekit/incremark-core

English | [简体中文](https://github.com/quirekit/quirekit/blob/main/packages/incremark-core/README.zh-CN.md)

[Documentation](https://markdown.quirekit.com/en/) · [Live Streaming Playground](https://markdown.quirekit.com/en/playground) · [QuireKit](https://quirekit.com) · [GitHub](https://github.com/quirekit/quirekit)

Framework-neutral incremental Markdown parsing core powered by Lezer. Designed for LLM / AI chat streaming responses and long documents: it keeps the original Markdown text and parser state across incoming chunks without re-parsing the whole document on every token. Both Vue (`@quirekit/incremark`) and React (`@quirekit/incremark-react`) readers build on this core.

## Why Incremark

- **Incremental parsing for streaming text**: Reuse parsed syntax trees as tokens arrive instead of re-parsing the full Markdown string on every chunk.
- **Late-arriving references**: Handles link reference definitions and footnotes that arrive later in a stream and updates earlier references cleanly.
- **Framework-neutral**: Works in browsers, Node.js, or custom UI renderers with zero Vue or React dependency.
- **Bounded work on long inputs**: Supports staged parsing via `pending` and `advance()` so huge responses do not block the main thread.

## Installation

```bash
npm install @quirekit/incremark-core
```

## Usage

Use `MarkdownStream` to accumulate text. If you need a visible reader, use the Incremark component for your framework.

```ts
import { MarkdownStream } from '@quirekit/incremark-core'

const stream = new MarkdownStream()
stream.append('# Hello\n\n')
stream.append('A complete paragraph.')
console.log(stream.content)
```

## Things to know

- `append()` receives new text; `update()` receives the full text. Do not confuse the two.
- Long inputs may be parsed in stages. A custom reader must handle `pending` and call `advance()` to continue parsing.

## Related packages & links

- [Incremark Documentation & Live Playground](https://markdown.quirekit.com/en/)
- [Vue 3 reader (`@quirekit/incremark`)](https://www.npmjs.com/package/@quirekit/incremark)
- [React 18 and 19 reader (`@quirekit/incremark-react`)](https://www.npmjs.com/package/@quirekit/incremark-react)
- [Source-first Markdown editor (`@quirekit/msfe-core`)](https://msfe.quirekit.com/en/)

## License

MIT. See [LICENSE.md](https://github.com/quirekit/quirekit/blob/main/packages/incremark-core/LICENSE.md) and [THIRD_PARTY_NOTICES.md](https://github.com/quirekit/quirekit/blob/main/packages/incremark-core/THIRD_PARTY_NOTICES.md).
