# @quirekit/classic-editor

English | [简体中文](https://github.com/quirekit/quirekit/blob/main/packages/classic-editor/README.zh-CN.md)

[Classic Documentation](https://docs.quirekit.com/en/classic) · [Live Demo](https://quirekit.com/#try-classic) · [QuireKit](https://quirekit.com) · [GitHub](https://github.com/quirekit/quirekit)

QuireKit’s MIT-licensed paginated Canvas/SVG document editor shell built on ProseMirror and Tiptap-compatible extensions. Provides the toolbar, page stage, selections, plugin contribution runtime, themes, and controls for embedded objects. Pair it with QuireKit's Word preset for full Word-compatible headers, footers, tables, and DOCX round-trip editing.

## Installation

```bash
npm install @quirekit/classic-editor
```

## Usage

Mount it in a browser with `createClassicEditor({ element, preset, plugins })`. The `preset` selects document features; `plugins` add interface features such as file actions. See the [Classic Quick Start](https://docs.quirekit.com/en/classic/quick-start) for a full setup example.

## Things to know

- Import `@quirekit/classic-editor/styles.css`. Vue components are exported from `@quirekit/classic-editor/vue`.
- Read the document with the instance’s `getJSON()` and call `destroy()` when finished.
- Your app supplies persistence, uploads and authentication. Public packages are currently alpha; check API changes when upgrading.

## Related documentation

- [Classic Editor Guide](https://docs.quirekit.com/en/classic)
- [QuireKit Core & Extension API](https://docs.quirekit.com/en/)
- [Live Classic Editor Demo](https://quirekit.com/#try-classic)

## License

MIT. See [LICENSE.md](https://github.com/quirekit/quirekit/blob/main/packages/classic-editor/LICENSE.md) and [THIRD_PARTY_NOTICES.md](https://github.com/quirekit/quirekit/blob/main/packages/classic-editor/THIRD_PARTY_NOTICES.md).
