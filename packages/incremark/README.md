# @quirekit/incremark

English | [简体中文](https://github.com/quirekit/quirekit/blob/main/packages/incremark/README.zh-CN.md)

[Documentation](https://markdown.quirekit.com/en/) · [Live Streaming Playground](https://markdown.quirekit.com/en/playground) · [Streaming Guide](https://markdown.quirekit.com/en/guide/streaming) · [QuireKit](https://quirekit.com)

A Vue 3 streaming Markdown reader built on Lezer incremental parsing. Render complete Markdown documents and live token-by-token AI / LLM responses without full-document flicker, while supporting custom Vue components, custom syntax extensions, and late-arriving link/footnote definitions.

> For **React 18 or 19**, use [`@quirekit/incremark-react`](https://github.com/quirekit/quirekit/tree/main/packages/incremark-react). To parse Markdown without Vue or React, use [`@quirekit/incremark-core`](https://github.com/quirekit/quirekit/tree/main/packages/incremark-core), the parser shared by both readers.

## Key features

- **Smooth LLM streaming**: Incremental Lezer parsing avoids reparsing and re-mounting unchanged blocks as tokens stream in.
- **Custom Vue components & syntax**: Override links, code blocks, tables, or register custom domain nodes and cards.
- **Safe HTML policy**: Explicit HTML handling policy instead of blindly injecting untrusted markup.
- **Shared rules with React & MSFE**: Uses the exact same parser core (`@quirekit/incremark-core`) as `@quirekit/incremark-react` and `@quirekit/md-editor`.

## Installation

```bash
npm install @quirekit/incremark
```

## Usage

Pass the full current text as `content`. For streaming responses, each update should contain all text received so far, not just the newest chunk.

```vue
<script setup lang="ts">
import { QuireMarkdown } from '@quirekit/incremark/vue'
import '@quirekit/incremark/styles.css'

const content = '## Hello\n\nThis is **Markdown**.'
</script>

<template>
  <QuireMarkdown :content="content" />
</template>
```

## Things to know

- Use `status="receiving"` while streaming and `complete` when finished. Change `identity` for a new message so the component can release the previous message’s resources.
- Do not treat HTML inside Markdown as a trusted page. Configure an explicit HTML handling policy when enabling it.

## Related packages & links

- [Incremark Documentation & Live Playground](https://markdown.quirekit.com/en/)
- [React component (`@quirekit/incremark-react`)](https://www.npmjs.com/package/@quirekit/incremark-react)
- [Framework-neutral parser core (`@quirekit/incremark-core`)](https://www.npmjs.com/package/@quirekit/incremark-core)
- [Editable Markdown editor (`@quirekit/md-editor`)](https://msfe.quirekit.com/en/md-editor/)

## License

MIT. See [LICENSE.md](https://github.com/quirekit/quirekit/blob/main/packages/incremark/LICENSE.md) and [THIRD_PARTY_NOTICES.md](https://github.com/quirekit/quirekit/blob/main/packages/incremark/THIRD_PARTY_NOTICES.md).
