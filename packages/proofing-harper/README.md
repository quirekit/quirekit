# @quirekit/proofing-harper

English | [简体中文](https://github.com/quirekit/quirekit/blob/main/packages/proofing-harper/README.zh-CN.md)

[Documentation](https://docs.quirekit.com/en/) · [QuireKit](https://quirekit.com) · [GitHub](https://github.com/quirekit/quirekit)

Privacy-first, client-side English grammar and spell-checking provider powered by **Harper** (WebAssembly) for QuireKit editors. Runs directly in the browser without sending document text to external servers, returning issue ranges and suggested replacements.

## Installation

```bash
npm install @quirekit/proofing-harper @quirekit/extension-proofing
```

## Usage

Create a service with `createHarperProofingProvider()` and pass it to the configuration of `@quirekit/extension-proofing`. The extension highlights issues and surfaces suggestions inside the document.

## Things to know

- Supply the required engine resources or dictionaries. Language coverage depends on the configuration.
- Suggestions assist review; the user decides whether to apply them.

## Related documentation

- [QuireKit Documentation](https://docs.quirekit.com/en/)
- [Editor proofing extension (`@quirekit/extension-proofing`)](https://github.com/quirekit/quirekit/tree/main/packages/extensions/proofing)

## License

MIT. See [LICENSE.md](https://github.com/quirekit/quirekit/blob/main/packages/proofing-harper/LICENSE.md) and [THIRD_PARTY_NOTICES.md](https://github.com/quirekit/quirekit/blob/main/packages/proofing-harper/THIRD_PARTY_NOTICES.md).
