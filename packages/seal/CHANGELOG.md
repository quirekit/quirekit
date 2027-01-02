# @quirekit/seal

## 0.5.4

## 0.5.3

## 0.5.2

## 0.5.1

## 0.5.0

## 0.4.0

### Patch Changes

- The PDF editor signs through certificate sources and a signing service registered with the new `signing` option, as the OFD editor does. A source binds a saved signature or seal to the user's certificate, the binding is saved with the library item, and signing runs in two steps so the private key stays with the service; a service that offers `timestamp` adds an RFC 3161 signature timestamp. `createPdfTestSigningPlatform()` provides test certificates and test timestamps for trying the flow. `@quirekit/seal` adds `bindSealLibraryItem` and `unbindSealLibraryItem` for writing bindings back to a library.

  PDF 编辑器与 OFD 编辑器一样，经新增的 `signing` 选项注册证书来源和签名服务后签署：来源把已保存的签名或印章绑定到用户证书，绑定随库项保存；签署分两步完成，私钥始终留在签名服务中；服务提供 `timestamp` 时附加 RFC 3161 签名时间戳。`createPdfTestSigningPlatform()` 提供测试证书和测试时间戳，用于试用签署流程。`@quirekit/seal` 新增 `bindSealLibraryItem` 与 `unbindSealLibraryItem`，用于把绑定写回签名与印章库。

## 0.3.3

## 0.3.2

## 0.3.1

## 0.3.0

## 0.2.1

## 0.2.0

## 0.1.0

### Patch Changes

- Four editor-independent helpers are now published: `@quirekit/extension-authoring` for extension options and command descriptions, `@quirekit/field-formula` for field codes and table formulas, `@quirekit/pointer` for counting consecutive clicks, and `@quirekit/seal` for drawing seal and name-stamp artwork as SVG or PNG.

  四个与编辑器无关的工具包开始发布：`@quirekit/extension-authoring` 处理扩展选项与命令说明，`@quirekit/field-formula` 解析域代码并计算表格公式，`@quirekit/pointer` 统计连续点击次数，`@quirekit/seal` 把印章与名章的外观画成 SVG 或 PNG。

- New package `@quirekit/seal` draws seal and name-stamp appearance artwork in millimetres: round, oval and square seals with arc text, a star or centre text, horizontal lines and a seal code, as SVG or as a 600 dpi two-colour indexed PNG in the browser. Presets follow DB4403/T 383.6 by default and also cover the State Council seal rules, social organisations and invoice seals. The artwork is an appearance only; electronic seals are still made by an electronic seal system and signed with the holder's certificate.

  新增 `@quirekit/seal`，按毫米绘制印章与名章的外观图样：圆形、椭圆形、正方形，支持弧形文字、五角星或中心文字、横排文字与印章编码，可输出 SVG，浏览器中还可输出 600 dpi 两色索引 PNG。预设缺省按 DB4403/T 383.6，另有国务院印章规定、社会组织与发票专用章的预设。图样只是外观；电子印章仍由电子印章系统制作，并用持有人的证书签署。

- Add a host-owned signature and seal library with typed, drawn and cleaned-photo signatures, shared creation and management controls, ordinary image insertion in Classic and OFD, and certificate bindings that retain each library item's identity. Fill reserved placements at the chosen appearance’s physical size while retaining their identity and page-edge rules. Protect visible SignedData signature appearances, reject stale signing appearances, and support atomic floating-image insertion on empty OFD pages.

  新增由宿主持久化的签名与印章库，支持输入、手绘、照片去底签名，共享创建与管理界面，Classic 与 OFD 普通图片插入，以及保持库项身份的证书绑定。支持为已有预留章位选用图样，并保留身份与页边规则。数字签名外观随 SignedData 受到保护，拒绝使用已过期的签署图样，并支持在 OFD 空白页原子插入浮动图片。
