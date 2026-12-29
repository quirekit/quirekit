# @quirekit/math-omml

English | [简体中文](https://github.com/quirekit/quirekit/blob/main/packages/math-omml/README.zh-CN.md)

[QuireKit](https://quirekit.com) · [Documentation](https://docs.quirekit.com/en/) · [Headless Math Editor (`@quirekit/math`)](https://www.npmjs.com/package/@quirekit/math) · [GitHub](https://github.com/quirekit/quirekit)

Bidirectional **LaTeX ↔ Word OMML** (Office Math Markup Language) converter and **OMML → MathML** renderer in TypeScript. Generates Word-native `<m:oMath>` / `<m:oMathPara>` XML so supported formulas open as native, editable Microsoft Word equations inside `.docx` files. Works in both browsers and Node.js with zero editor, DOM, or DOCX library dependencies.

It converts formulas, not complete LaTeX documents.

## Installation

```bash
npm install @quirekit/math-omml
```

## Usage

```ts
import { latexToOmml } from "@quirekit/math-omml";

const result = latexToOmml("x=\\frac{-b\\pm\\sqrt{b^2-4ac}}{2a}", { display: true });
if (result.ok) {
  result.xml;    // <m:oMathPara xmlns:m="…">…</m:oMathPara>; can be placed inside w:p
  result.losses; // Approximations for syntax Word cannot represent, such as "negative-space"
} else {
  result.diagnostic; // Unsupported source and its location; no partial result is returned
}
```

## API highlights

- `latexToOmml(latex, { display })` returns XML, order-preserving XML elements and a list of conversion losses.
- `decodeOmml(element)` reads any Word formula as LaTeX. Details LaTeX cannot express, such as colors, sizes, bookmarks, tracked changes and spacing settings, are left out, and pictures become `\qkobject{…}`; keep the original and apply edits with `updateOmml`.
- `updateOmml(element, latex, { display })` merges edited LaTeX into the original formula. Untouched parts stay exactly as they were and new content continues the surrounding formatting; `detailed` tells whether the result holds more than its LaTeX.
- `ommlToLatex(element)` is the strict conversion for callers that do not keep the original: it succeeds only when the LaTeX alone rebuilds the same formula and otherwise returns a reason.
- `encodeMathOmml(document, display)` encodes a parsed `@quirekit/math` document.
- `serializeOmml(element, { namespaces })` serializes order-preserving XML elements.
- `ommlToMathML(element)` converts OMML for display with the same structure as its LaTeX, adding colors, shading, strikes, local sizes and fixed brackets. Pictures and similar content appear as boxes and are listed in `approximations`.
- `ommlAppearance(element)` reports the base font size and whether the formula has formatting that only `ommlToMathML` draws.
- `canonicalOmml` / `sameOmml` / `ommlFingerprint` compare formula meaning, ignoring routine formatting changes, split runs and default-valued attributes introduced by Word when saving.

See [`@quirekit/math`](https://www.npmjs.com/package/@quirekit/math) for supported LaTeX syntax.

## License

MIT. See [LICENSE.md](https://github.com/quirekit/quirekit/blob/main/packages/math-omml/LICENSE.md).
