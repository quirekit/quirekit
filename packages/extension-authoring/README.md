# @quirekit/extension-authoring

English | [简体中文](./README.zh-CN.md)

Engine-neutral contracts for writing extensions: option merging and inheritance, command descriptions, and the normalization rules editors share for link targets, horizontal rule styles and text sorting. It depends on no editor.

## Install

```bash
npm install @quirekit/extension-authoring
```

## Usage

`@quirekit/core` and the MSFE core build their extension APIs on this package. An ordinary extension uses its editor's package, such as `defineCommand` from `@quirekit/core`; use this package directly when writing an engine adapter or reusing the same normalization rules outside an editor.

Attach a description to a command, then read it back from the installed command:

```ts
import { describeCommand, getCommandDescription } from "@quirekit/extension-authoring";

const setHeading = describeCommand((options: { level: number }) => applyHeading(options), {
  description: "Turns the block into a heading.",
  params: { type: "object", properties: { level: { type: "integer", minimum: 1, maximum: 6 } }, required: ["level"] },
  target: "block"
});

getCommandDescription<{ description: string }>(setHeading)?.description;
```

The package contains:

- Options and inheritance: `resolveOptions()` computes default options along an extension's inheritance chain and merges configuration; `field()` and `hook()` read the nearest defined field and hook, and a hook can call its parent; `mergeOptions()` and `cloneValue()` handle option values.
- Command descriptions: `describeCommand()`, `getCommandDescription()` and the `CommandDescriptor` type, covering the JSON Schema of the parameters, the target scope and the risk class.
- Links: `normalizeLinkHref()`, `isAllowedLinkHref()` and `normalizeLinkDisplayText()` validate and normalize link targets and display text.
- Horizontal rules: `horizontalRulePresets`, `defaultHorizontalRuleStyle` and `normalizeHorizontalRuleStyle()`.
- Text sorting: `readTextSortValue()`, `compareTextSortValues()` and `orderTextSortItems()` compare and order items by three key types: text, number and date.

## Notes

- A command description states facts. It grants no permission to run the command and does not interpret an engine's targets; the consuming runtime decides what to expose to AI.
- When options merge, objects merge level by level, while arrays and functions are replaced whole.

## License

[MIT](./LICENSE.md); third-party notices are in [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md).
