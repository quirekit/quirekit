# @quirekit/seal

[English](./README.md) | 简体中文

按毫米绘制印章与名章的外观图样：圆形、椭圆形、正方形，支持沿弧排列的文字、五角星或中心文字、横排文字和印章编码。
可输出 SVG；在浏览器中还可输出 600 dpi 的两色索引 PNG。

生成的只是外观图样，不带证书，不是电子印章。电子印章由电子印章系统制作并签名，签署文件则使用持有人的证书。

## 安装

```bash
npm install @quirekit/seal
```

## 使用方式

从 `sealPresets` 中选一个预设，或者自己写一个 `SealDesign`。`layoutSeal()` 返回以毫米为单位的图元，
`sealArtworkToSvg()` 把图元写成 SVG；`@quirekit/seal/browser` 的 `rasterizeSealArtwork()` 把图元绘制成 PNG，
并报告浏览器缺少的字体。预设缺省按 DB4403/T 383.6，每个预设都注明了依据。

```ts
import { findSealPreset, layoutSeal, sealArtworkToSvg } from "@quirekit/seal";
import { rasterizeSealArtwork } from "@quirekit/seal/browser";

const artwork = layoutSeal(findSealPreset("contract")!.design("示例科技有限公司"));
const svg = sealArtworkToSvg(artwork);
const { png, missingFonts } = await rasterizeSealArtwork(artwork);
```

字体只按名称引用，包内不附带。宋体、仿宋与 Arial 由宿主提供。

## 许可

[MIT](./LICENSE.md)；第三方声明见 [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md)。
