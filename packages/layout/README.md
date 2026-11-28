# @quirekit/layout

English | [简体中文](./README.zh-CN.md)

Handles text wrapping, pagination and table dimensions for document views. **This is an internal implementation package; its API may change between versions.**

## Usage

Use `@quirekit/view` or Classic for application integration. This package is published so those public packages can be installed; direct use is intended for maintaining the underlying implementation.

View implementations needing only word boundaries can import `@quirekit/layout/text/words` to share segmentation and word-range queries without loading font shaping or WASM.

Painting adapters can reuse `expandQuireTableBorderPaintStrokes`, `resolveQuireTableBorderLineDash` and
`resolveQuireTableBorderOccupancy` from `@quirekit/layout/table` for consistent solid, double and dashed bands and strokes.
Inputs and outputs use layout CSS pixels. Format adapters such as OFD convert units; the shared helpers do not inspect format nodes.

## Things to know

- Configure layout and fonts through the owning product so the application does not depend on internal structures.

## Related documentation

- [Document view](../view/README.md)
- [Classic editor](../classic-editor/README.md)

## License

[MIT](./LICENSE.md). Third-party notices: [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md).
