# @quirekit/ofd

[English](./README.md) | 简体中文

独立的 OFD 文件工具，可在浏览器和 Node.js 中使用。根入口负责创作文件，`/preservation` 入口负责保真读取与受限编辑，`/security` 入口负责验签，不依赖 QuireKit 编辑器、渲染器、DOM、文件系统或网络。

## 创建文件

下面创建一张 A4 页面并写入文字。调用方先提供 `fontBytes`，它是覆盖这些字符的字体文件字节。

```ts
import { OFDDocument } from "@quirekit/ofd";

const document = OFDDocument.create({
  metadata: {
    title: "Example",
    creator: "My application"
  }
});
const font = document.embedFont(fontBytes, {
  fontName: "Noto Sans CJK SC"
});
const page = document.addPage({ width: 210, height: 297 });

page.drawText("你好 OFD", {
  boundary: { x: 20, y: 20, width: 80, height: 8 },
  font,
  size: 5,
  origin: { x: 0, y: 5 }
});

const ofdBytes = await document.save();
```

`save()` 返回 `Uint8Array`。你可以在 Node 中保存到磁盘，在浏览器中转为 `Blob` 下载，也可以上传或交给其他工具。

## 坐标、字体和文件结构

- 坐标和页面尺寸使用毫米。
- 文字需要明确的位置。一个 `TextCode` 包含多个字符时需要 `DeltaX` 或 `DeltaY`，避免阅读器把字符画在同一处。
- 未提供 `codes` 时，`drawText()` 用 `fontkit` 从字体字节计算字符间距。连字、从右向左文字、竖排等复杂情况可以使用 `createOFDTextCode()` 和明确的文字布局。
- 字体和图片字节由调用方提供；本包不会扫描系统字体或抓取 URL。
- `fflate` 负责 ZIP，`@noble/hashes` 生成资源的 SHA-256 标识，`fontkit` 提供字体度量。
- XML、包路径、ID 和引用顺序由本包按 OFD 格式要求生成。
- 签名、时间戳和加密通过可替换接口接入，私钥和远程服务由应用管理。

把已经排好版的 QuireKit 文档导出为 OFD，请使用 [`@quirekit/ofd-renderer`](../ofd-renderer/README.zh-CN.md)。

## 保真读取已有文件

```ts
import { openOFDSource } from "@quirekit/ofd/preservation";

const source = openOFDSource(ofdBytes);
const unchanged = source.save(); // 无修改时整包字节保持一致，返回独立副本。
const first = source.objects[0];
if (first?.editable) {
  const changed = source.withBoundaries([
    { key: first.key, boundary: { ...first.boundary, x: first.boundary.x + 5 } }
  ]);
  const plan = changed.planSave();
  const output = changed.save();
}
```

保真入口按命名空间读取 UTF-8、UTF-16 和声明为 GB 18030 的文档与页面，保留原始 ZIP、未知 XML、附件和资源。
外来绘制图元缺少 ID 时仍保留并可供 scene 预览，但不进入 `objects` 编辑索引，也不自动补写 ID。
`apply()` 支持 `set-boundary`、`set-geometry` 和 `set-text-code`，一次原子提交可修改同一对象的不同字段。
对象索引包含有效 `ctm`、`transformable`、`transformRestrictions` 和文字段 `text` 元数据。
`TextCode` 读取支持 Unicode、OFD 十六进制转义、紧凑偏移队列和继承起点。
文字替换接收已有 `OFDTextCode` 类型，调用方提供逐字定位结果并负责字体字形覆盖。
文字可清空为空 TextCode，并在保存重开后继续写入。成对空标签、自闭合标签、注释与 CDATA 保留原有词法内容。
完整一对一 `CGTransform` 通过 `text.glyphs` 读取，改变映射文字时，`set-text-code` 需要提供对应 TextCode 的 `glyphs`。
复杂字形映射、显式裁剪和图像边框通过对应能力的限制信息报告。
净修改按源区间写入目标属性或文字内容，其他条目内容字节相同。新 ZIP 的压缩及元数据可能变化。
恢复全部原始字段后，输出恢复为原始整包字节。带签名容器默认只读（`signatureLocked`），状态为 `present-unverified`；
宿主确认后调用 `source.releaseSignatures()` 得到可编辑的工作快照，签名列表、描述文件和签名值原样保留，
修改受保护文件后原签名失效，验签报告“签后被改”。
历史版本、编辑权限和有效期条件也会限制编辑。
`documentType` 读取主入口的 DocType 声明，不代表合规验证结果。声明为 `OFD-A` 的归档容器只读，
包括空白页上的页面、资源与自定义标引修改；无修改保存仍返回原始整包字节。
宿主确认后可调用 `source.releaseArchive()`，获得主入口声明为普通 `OFD` 的可编辑工作快照。
原 source 及其保存字节保持不变，新快照仅修改 `OFD.xml` 的 DocType，保留对象身份、资源、语义及未知条目。
普通 OFD 调用为 no-op；签名、权限、有效期和版本等独立限制仍会拒绝转换，签名文件先调用 `releaseSignatures()`。
接口不读写磁盘或网络，也不要求另存文件：浏览器可下载工作版本，在线或磁盘宿主可确认后保存回原位置。
普通写入输出 `OFD`，生成软件通过 `metadata.creator` 传入，不自动声明 OFD-A，也不提供完整归档验证。
命令、选区、撤销和插件组合见 [`@quirekit/ofd-editor-core`](../ofd-editor-core/README.zh-CN.md)。

结构编辑通过 `replace-text-objects` 替换同一绘制上下文中的文字对象，或在模板对象后插入新对象。
非空 `keys` 配合空 `objects` 删除已验证的文字组及显式指定的装饰，保留无关绘制；空组与空插入仍拒绝。
同一 Layer 中只有 ID 的 PageBlock 可以跨组关联，扩展分组保留独立边界。
操作接收原生 ID、源绘制模板、Boundary、字号和定位 TextCode。`nextObjectId(documentPath)`
结合文档、页面及已声明资源中的 ID 分配可用数字，写入时同步更新 MaxUnitID。
`set-custom-data` 将命名空间业务文本经标准 CustomTags 引用保存，`readCustomData(documentPath, namespace)`
读取对应文本。已有其他命名空间和资源由原始条目保留。结构与字段修改共用原子权限检查及保存基线。

`insert-image` 接收 `anchorKey`、新数字 `id`、毫米 `boundary` 和 PNG/JPEG `data`，
原子创建 ImageObject、PageRes 与图片字节条目。图片资源占用 `id + 1`，数据上限 20 MiB。
`insert-grid` 接收相同的源锚点/ID/边界以及 `rows`、`columns`，生成标准网格 PathObject。
结构操作按顺序解析，后续操作可以引用同一原子事务中新建的源锚点。

`set-grid({ key, boundary, rowHeights, columnWidths })` 更新无变换、可编辑 PathObject 的网格几何，
各轨道使用正毫米值且总和必须匹配边界，最多 100 行、20 列。原生 ID、绘制样式与相邻 XML 保留；
不透明路径内容、歧义数据、裁剪、重复赋值或与同目标字段写入冲突均拒绝。该格式操作不解释表格语义。

`replace-rectangles` 通过 `anchorKey`、显式 `keys` 和 `rectangles` 替换拥有的矩形绘制，
在锚点之前输出标准不透明 RGB PathObject，保留锚点、文字及无关 XML。已有矩形可复用 ID，
新 ID 必须空闲；跨绘制上下文、重复身份、字段写入冲突或非法颜色/尺寸整体拒绝。空列表删除原矩形。
格式库只拥有绘制替换；单元格身份与外观语义由编辑器内核管理。

`replace-strokes({ anchorKey, keys, paths })` 在锚点之后替换显式拥有的描边路径。每条路径包含 `id`、毫米 `boundary`、
成对 move/line `commands`、正数 `width`、不透明 RGB `color` 与线型对应的 `dash` 数组；使用标准 PathObject，
固定 Butt/Miter、不填充。空列表删除原路径，已有 ID 可复用，所有目标须在同一绘制上下文，非法输入整体拒绝。
`source.readStrokePath(key)` 只读取直接表达的简单线条，不猜测继承绘制、变换、透明、渐变或未知语义。
`set-grid` 的可选 `stroke` 可关闭网格绘制，同时保留其几何与身份；省略时不改现有 Stroke。

`embed-font` 接收 `documentPath`、新数字 `id`、字体 `name` 和完整 `data`，按文档添加独立字体资源。
`hasDocumentFont(documentPath, id)` 查询字体是否在文档共享资源中声明，排除仅在某页可见的引用，可用于验证文档级字体默认值。
文字替换对象可提供 `fontId` 和完整 `glyphs`，同一事务可先嵌入字体再写入对应文字。
新增资源保留原字体和其他源条目，文档及页面的重复资源引用参与完整引用验证。
业务文本使用 CDATA 保存，支持 JSON、XML 特殊字符和 CDATA 终止串的无损读取。

## 读取固定版式场景

```ts
import { readOFDScene } from "@quirekit/ofd/scene";

const scene = readOFDScene(source);
const firstPage = scene.pages[0];
const compatibility = scene.diagnostics;
```

场景解析页面尺寸、资源位置、模板、路径、文字定位、字符到字形映射、图片和复合图元，
使用 OFD 毫米坐标，资源数据作为独立副本交给消费者。
基础 RGB/灰度颜色和填充路径裁剪具有明确显示数据。覆盖范围外的内容报告到 `diagnostics`。
失效的颜色空间引用仅在没有索引色/文档默认空间且明确提供三个 8 位整数分量时，按 RGB 预览并报告诊断。
兼容显示不会修复原件或扩大编辑权限，也不代表文件通过完整标准校验。
签章外观支持 SES 1/4/5 中的 PNG、JPEG 和单页嵌入 OFD，按 `StampAnnot` 的页面、边界和局部裁剪显示。
章内资源与编辑身份隔离；不支持或损坏的外观报告诊断。显示外观不代表验签通过，验签见下一节，不修改签名原件。
浏览器交互与字形轮廓绘制由独立视图包承担。完整符合性验证继续由后续标准覆盖实现。
挂载方式见[OFD 视图](../ofd-editor-view/README.zh-CN.md)。

## 验证签名

```ts
import { createOFDCryptoAlgorithms, verifyOFDSignatures } from "@quirekit/ofd/security";

const report = await verifyOFDSignatures(bytes, {
  // 可选：注册或覆盖算法；接入方的证书链、吊销与时间戳策略。
  algorithms: createOFDCryptoAlgorithms({ digests: [], verifiers: [] }),
  checkCertificate: async ({ certificate }) => ({ trusted: await myTrustStore.accepts(certificate.der) })
});
for (const signature of report.signatures) console.log(signature.id, signature.status, signature.changes);
```

按 GB/T 33190 第 18 章与 GM/T 0099 的验签流程，重算 `References` 中每个受保护文件的摘要，并用签名者证书公钥校验签名值。
识别 GB/T 38540 电子签章（V4、V5）、GM/T 0031 电子签章（V1）与 CMS SignedData（含 GB/T 35275），内置 SM2/SM3、
RSA/SHA-256 以及 SHA-1、MD5 摘要。结果为 `valid`、`modified`（列出被改或缺失的文件）或 `unverifiable`（附原因）。
证书只解析不信任；信任根、证书链、吊销和时间戳由 `checkCertificate` 决定，未提供时标为未核验。
输入也可以是 `OFDSourceDocument`，用于检查尚未保存的编辑。

## 许可

[MIT](./LICENSE.md)
