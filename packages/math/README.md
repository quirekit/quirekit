# @quirekit/math

English | [简体中文](https://github.com/quirekit/quirekit/blob/main/packages/math/README.zh-CN.md)

[QuireKit](https://quirekit.com) · [Documentation](https://docs.quirekit.com/en/) · [LaTeX ↔ Word OMML (`@quirekit/math-omml`)](https://www.npmjs.com/package/@quirekit/math-omml) · [GitHub](https://github.com/quirekit/quirekit)

Headless, framework-agnostic math and formula editor core in TypeScript. Keeps exact LaTeX source, structural cursor and selection inside formulas, more than 160 built-in math templates, bilingual search, and local undo/redo history — with zero Vue, React, or QuireKit editor dependency.

## Installation

```bash
npm install @quirekit/math
```

## Usage

```ts
import { createMathEditor } from '@quirekit/math'

const editor = createMathEditor({ latex: '' })
const stop = editor.subscribe(snapshot => console.log(snapshot.draft))
editor.chooseCommand('fraction')
editor.insertText('a')
editor.move('next')
editor.insertText('b')
stop()
editor.destroy()
```

Connect `getSnapshot()` / `subscribe()` to any framework's state management. `@quirekit/math/browser` optionally connects browser input methods, pointer interaction and numeric overlays. `@quirekit/math-mathjax` provides a replaceable SVG layout backend, `@quirekit/math-omml` converts LaTeX to and from Word OMML, and `@quirekit/math-ui` provides a Vue interface. Your application owns controls, appearance and persistence.

The complete integration guide is on [QuireKit Design](https://design.quirekit.com/components/math-editor).

## License

MIT. See [LICENSE.md](https://github.com/quirekit/quirekit/blob/main/packages/math/LICENSE.md).
