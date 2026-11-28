# @quirekit/seal

English | [简体中文](./README.zh-CN.md)

Draws seal and name-stamp appearance artwork in millimetres: round, oval and square seals with arc text, a star or
centre text, horizontal lines and a seal code. Output is SVG, or a 600 dpi two-colour indexed PNG in the browser.

The artwork is an appearance only. It carries no certificate and is not an electronic seal: an electronic seal is
made and signed by an electronic seal system, and documents are signed with the holder's certificate.

## Installation

```bash
npm install @quirekit/seal
```

## Usage

Start from a preset in `sealPresets`, or write a `SealDesign`. `layoutSeal()` returns primitives in millimetres,
`sealArtworkToSvg()` writes them as SVG, and `rasterizeSealArtwork()` from `@quirekit/seal/browser` draws them as PNG
and reports fonts the browser does not have. Presets follow DB4403/T 383.6 by default; each preset names its source.

```ts
import { findSealPreset, layoutSeal, sealArtworkToSvg } from "@quirekit/seal";
import { rasterizeSealArtwork } from "@quirekit/seal/browser";

const artwork = layoutSeal(findSealPreset("contract")!.design("Example Co., Ltd."));
const svg = sealArtworkToSvg(artwork);
const { png, missingFonts } = await rasterizeSealArtwork(artwork);
```

Fonts are referenced by name and are not bundled. Song (宋体), FangSong (仿宋) and Arial must come from the host.

## License

[MIT](./LICENSE.md). Third-party notices: [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md).
