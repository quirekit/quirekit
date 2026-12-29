# @quirekit/numbering

English | [简体中文](./README.zh-CN.md)

The rules of numbered, bulleted and task lists: how numbers are written, how paragraphs are counted, and what stands before the text. It depends on no editor and reads no file format, so editors and converters give the same list the same numbers.

## Installation

```bash
npm install @quirekit/numbering
```

## Usage

Give the counter each list paragraph in document order; paragraphs with the same `key` count on from each other.

```ts
import { createNumberingCounter, type NumberingLevel } from "@quirekit/numbering";

const levels: NumberingLevel[] = [
  { format: "upperRoman", text: "%1.", start: 1 },
  { format: "decimal", text: "%1.%2", start: 1, isLegal: true }
];
const counter = createNumberingCounter();
counter.next({ key: "a", levels, level: 0 }).text; // "I."
counter.next({ key: "a", levels, level: 1 }).text; // "1.1"
```

- `formatNumber()` writes one number in any of 62 formats, and `formatMarker()` fills in a level's template.
- `startOverride` restarts at a number, `checked` marks a task, and `counted` tells how an undecided insertion or deletion takes part in the numbers.
- `counters()` returns the numbers reached, to pass to `createNumberingCounter()` for the next part of a document.
- `mergeIndentation()`, `resolveMarkerTab()` and `resolvePictureSize()` place the marker and the text after it. Tab positions are twips and picture sizes points.
- `readSequenceActions()` tells whether a paragraph can restart its numbers or continue an earlier list.
- `numberingPresets` has the built-in list styles, with lengths in twips.

Drawing the marker, its font and color, and editing the document stay with the editor.

## License

[MIT](./LICENSE.md)
