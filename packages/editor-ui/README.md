# @quirekit/editor-ui

English | [简体中文](./README.zh-CN.md)

Reusable interface logic for editor toolbars, suggestion lists, block menus and drag interactions.

## Installation

```bash
npm install @quirekit/editor-ui
```

## Usage

Use controllers from the root entry when building an editor interface. Vue interfaces are exported from `@quirekit/editor-ui/vue`. Actual document changes still go through Core commands.

For table controls alone, import `EditorUITableChrome` and its geometry/rail helpers from
`@quirekit/editor-ui/vue/table`, and load `@quirekit/editor-ui/styles.css`. This entry consumes viewport/scroll
rectangles and selection, insertion and resize callbacks without mounting a document or input engine.
Adapters such as Classic and OFD retain ownership of their models, selections and transactions.

`documentRoot` identifies another renderer's document surface for discovering physical-edge hover and resize handles.
`constrainResize(request)` receives unscaled source CSS-pixel sizes and returns the size allowed by the host model.
Preview and final submission use the same constraint; nonfinite or nonpositive results cancel the gesture.
Layout identity changes, Escape and lost capture also cancel the preview.

Reuse `EditorUIFontField` and `EditorUIStyleField` from `@quirekit/editor-ui/vue/formatting`.
The style field accepts options, a current value and an `item` preview slot without owning a document style model.
`createEditorFontSizeOptions`, `resolveEditorFontSizeControlValue` and `resolveEditorFontSizeSelection` share
Chinese size names, numeric presets and half-point input precision. Hosts still submit commands and restore selections.

`@quirekit/editor-ui/vue/table` also provides `EditorUITableBorderPanel`, sharing border topology icons, styles, points and color controls.
Hosts supply supported actions, values, disabled reasons and localized labels, and handle `select/style/width/flushWidth/color` events.
`createEditorUIBorderWidthInput(readTarget, commit)` coalesces only width input intent within 300 ms; cancel on target changes, closing or teardown,
and flush on Enter/blur. It neither changes the model nor delays selection or painting subscriptions.

The same entry exports `EditorUITableStylePanel` and `EditorUITableStylePreview` for a shared style gallery, region switches
and keep-formatting option. Hosts supply resolved thumbnail cells/pens, choices and localized labels, and handle
`select/option/keepFormatting` events. Previews use independent SVG coordinates and paint shared edges once; style inheritance,
format-specific units, transactions and selection restoration remain host-owned, without a Word registry or OFD XML dependency.

`EditorUITableSplitPanel` from the same entry shares the Classic and OFD split form. It accepts string
`rows/columns` drafts, `available/disabled/feedback`, and a `label(zh, en)` localizer, emitting
`update:rows/update:columns/apply`. Consumers own presets, valid counts, stale-target checks, mutation and focus restoration;
the component owns no document model.

## Related documentation

- [Related package](../ui/README.md)

## License

[MIT](./LICENSE.md). Third-party notices: [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md).
