# @quirekit/incremark-react

English | [简体中文](https://github.com/quirekit/quirekit/blob/main/packages/incremark-react/README.zh-CN.md)

[React Guide](https://markdown.quirekit.com/en/guide/react) · [Live Streaming Playground](https://markdown.quirekit.com/en/playground) · [Streaming Guide](https://markdown.quirekit.com/en/guide/streaming) · [QuireKit](https://quirekit.com)

Incremark displays Markdown articles and streaming AI responses in React 18 and 19. Built on Lezer incremental parsing, it updates streaming chat messages smoothly with component overrides, custom syntax extensions, SSR support, and late-arriving reference/footnote resolution.

> For **Vue 3**, use [`@quirekit/incremark`](https://github.com/quirekit/quirekit/tree/main/packages/incremark). To parse Markdown without Vue or React, use [`@quirekit/incremark-core`](https://github.com/quirekit/quirekit/tree/main/packages/incremark-core), the parser shared by both readers.

## Key features

- **Incremental streaming for LLM chat**: Parses incoming Markdown incrementally instead of re-parsing the entire message on every chunk.
- **Custom React components & syntax**: Replace links, code blocks, or tables with your own React components, or extend Markdown with custom domain syntax.
- **SSR & reading cache**: Supports server rendering and committed reading caches.
- **Shared semantics across Vue & React**: Identical Markdown parsing rules to `@quirekit/incremark` (Vue 3) and `@quirekit/msfe-react`.

## Installation

```bash
npm install @quirekit/incremark-react @quirekit/ui-react
```

Use matching major versions of `react` and `react-dom`.

## Usage

Pass the full current Markdown text from your React page.

```tsx
import { QuireMarkdown } from '@quirekit/incremark-react'
import '@quirekit/ui-react/styles.css'
import '@quirekit/incremark-react/styles.css'

export default function Article() {
  return <QuireMarkdown content={'# Hello\n\nThis is **Markdown**.'} />
}
```

## Things to know

- For streaming, pass accumulated text and set `status` (`"receiving"` while streaming, `"complete"` when finished). Use a new `identity` for a new message.
- This component is for reading. Use `@quirekit/msfe-react` for editable Markdown documents.

## Related packages & links

- [Incremark React Guide & Live Playground](https://markdown.quirekit.com/en/guide/react)
- [Framework-neutral parser core (`@quirekit/incremark-core`)](https://www.npmjs.com/package/@quirekit/incremark-core)
- [Vue 3 reader (`@quirekit/incremark`)](https://www.npmjs.com/package/@quirekit/incremark)
- [Source-first React Markdown editor (`@quirekit/msfe-react`)](https://msfe.quirekit.com/en/)

## License

MIT. See [LICENSE.md](https://github.com/quirekit/quirekit/blob/main/packages/incremark-react/LICENSE.md) and [THIRD_PARTY_NOTICES.md](https://github.com/quirekit/quirekit/blob/main/packages/incremark-react/THIRD_PARTY_NOTICES.md).
