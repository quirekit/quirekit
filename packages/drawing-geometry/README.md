# @quirekit/drawing-geometry

English | [简体中文](./README.zh-CN.md)

Calculates paths, connection points and text areas for document shapes so display and export use the same definitions.

## Installation

```bash
npm install @quirekit/drawing-geometry
```

## Usage

Check a shape name with `isDrawingPreset()`, then use `resolveDrawingPreset()` with dimensions and adjustment values to calculate geometry. It returns data and does not create a canvas or editor.

For WordArt, call `resolveDrawingTextWarp({ preset: "textWave1" }, 400, 100)` to evaluate the paths in local coordinates. Each `path.at(0.5)` samples half of that path’s arc length. Use `readDrawingWarpInk()` with the host font service to obtain baseline-relative contours. Pass each cluster’s line, position, advance and segments to `projectDrawingWarpGlyphs()` to fit the rows across bands. For a single outline, `projectDrawingWarpOutline()` maps endpoints and controls. When only cluster metrics are available, use `resolveDrawingWarpShape()` followed by `placeDrawingWarpGlyphs()` for approximate transforms.

## Related documentation

- [Related package](../flowchart/README.md)

## License

[MIT](./LICENSE.md). Third-party notices: [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md).
