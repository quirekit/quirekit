# @quirekit/license

## 0.5.4

## 0.5.3

## 0.5.2

## 0.5.1

### Patch Changes

- All 14 brushes, workshop tools, the collaboration client and diagram conversion now ship under MIT in `@quirekit/whiteboard-editor`. The default editor and static previews include every brush. Use `whiteboardExtensions` from `@quirekit/whiteboard-editor/extensions` to enable all tools. Existing `@quirekit/whiteboard-pro` imports remain compatible. AI notes retain their separate license.

  `@quirekit/whiteboard-editor` 现以 MIT 许可提供全部 14 种笔刷、工作坊、协作客户端和图表转换。默认编辑器与静态预览支持全部笔刷。从 `@quirekit/whiteboard-editor/extensions` 导入 `whiteboardExtensions` 可启用完整工具集。原有 `@quirekit/whiteboard-pro` 导入路径继续可用，AI 笔记仍单独授权。

## 0.5.0

### Patch Changes

- License professional whiteboard features separately. Trusted OEM vendors with offline issuance enabled can receive permanent certificates. Offline sub-licenses still require address binding.

  白板专业功能可单独授权。允许离线签发的可信 OEM 厂商可使用永久证书，离线子码仍须绑定地址。

- Both UI adapters can now use the same product license status for the Developer Edition notice. A workspace follows changes to the application's key and stops listening on unmount.

  两个框架的工作区现在共用产品授权状态来显示开发版提示。工作区随应用授权变化自动更新，卸载时解除监听。

## 0.4.0

### Patch Changes

- Commercial license 0.12: clause 11 now covers license keys with an expiry date and permanent keys alongside keys with a last covered release date. A key issued for a paid annual term expires thirty days after the term ends; after that the interface and exported files show the evaluation notice. A Classic key now also covers standalone use of the DOCX SDK within the same application.

  商业许可证 0.12：第 11 条在“覆盖新版本的最后日期”之外，增加带到期日期的授权码与永久授权码。按年付费签发的授权码在付费期限届满后第三十天到期，之后界面与导出文件显示评估标记。Classic 授权码另外覆盖在同一应用内独立使用 DOCX SDK。

- Issuance now reduces pasted addresses to the host name browsers report, dropping scheme, port and path and converting international domain names, and rejects entries that can never match, so bound keys no longer fail because of how an address was typed.

  签发时自动把粘贴的地址规范为浏览器报告的主机名，去掉协议、端口和路径并转换中文域名，无法匹配的写法直接报错，绑定地址的授权码不会再因填写格式而失效。

- Commercial components without a license key now run as QuireKit Developer Edition under "Free to develop, license to ship": the interface badge, page watermark, console notice and the mark in exported DOCX, PDF and OFD files read "QuireKit Developer Edition" (exports carry `QuireKit 开发版 · quirekit.com`) instead of the evaluation wording. A valid license key still removes the mark, and local development hosts still show none.

  未设置授权码的商业组件改为以“QuireKit 开发版”运行，概念为“免费开发，上线授权”：界面角标、页面水印、控制台提示以及导出的 DOCX、PDF、OFD 中的标识改为“QuireKit 开发版”（导出文件写 `QuireKit 开发版 · quirekit.com`），不再使用“评估版”说法。设置有效授权码仍会去除标识，本地开发环境仍不显示。

- MD Editor, OFD Editor and Sheets license keys now cover the DOCX SDK only inside their own Word conversions, as section 11 of the commercial license states; calling `lit-docx`, `lit-docx-html` or `markdown-docx` directly needs a DOCX SDK or Classic key, and Classic keys keep covering standalone DOCX use. Product packages declare their conversions with the new `runAsQuireKitProduct`; key format and issued keys are unchanged.

  MD 增强、OFD 编辑器与表格的授权码改为只在各自产品的 Word 转换内覆盖 DOCX SDK，与商业许可证第 11 条一致；直接调用 `lit-docx`、`lit-docx-html` 或 `markdown-docx` 需要 DOCX SDK 或 Classic 授权码，Classic 授权码仍覆盖独立使用 DOCX SDK。产品包通过新增的 `runAsQuireKitProduct` 声明自己的转换；授权码格式与已签发的授权码不变。

- A key with a last covered date now keeps licensing later patch releases of every major.minor line first released on or before that date, as the commercial license states.

  带升级截止日期的授权码，现在覆盖截止日期前已发布的主次版本线的后续补丁版本，与商业许可证一致。

- License keys can bind a whole private network, such as `192.168.*.*`, `10.*.*.*` or `172.16.*.*`. Public addresses and OEM sub-licenses stay limited to one `/24` block. Pages need this release or later to accept such keys.

  授权码可绑定整个私有网段，例如 `192.168.*.*`、`10.*.*.*`、`172.16.*.*`；公网地址与 OEM 子码仍最宽一个 C 段。页面需使用本版本或更高版本才能识别这类授权码。

- Issuing a key in Chrome accepts wildcard addresses such as `*.example.com` and `192.168.10.*` instead of rejecting them as invalid.

  在 Chrome 中签发授权码时，`*.example.com`、`192.168.10.*` 这类通配地址不再被误报为无效地址。

- Adds the `pdf` product line for the PDF editor. `PdfEditor` takes a `licenseKey`; without a key that covers the PDF editor, the workspace shows the "QuireKit Developer Edition" notice, which never blocks page interaction.

  授权体系新增 PDF 编辑器产品线 `pdf`。`PdfEditor` 新增 `licenseKey` 参数；未配置覆盖 PDF 编辑器的授权时，工作区显示“QuireKit 开发版”提示，提示不会拦截页面操作。

## 0.3.3

## 0.3.2

## 0.3.1

### Patch Changes

- Support time-limited and permanent standard license keys alongside release-cutoff keys. Mounted evaluation notices and subsequent exports reflect expiry, and replacing a key applies the renewed term.

  标准授权码新增限时使用和永久授权，继续支持按版本截止。限时授权到期时，已打开的界面和后续导出恢复评估标记，替换授权码后应用续期期限。

## 0.3.0

### Patch Changes

- Add the `ofd` commercial product line (covering built-in `docx` and `export` flows) and mount the commercial evaluation watermark and badge inside `@quirekit/ofd-editor-view` (with core declaration in `@quirekit/ofd-editor-core`), automatically hidden on local development hosts or when a valid license key is configured.

  新增 `ofd` 商业产品线（包含内置 Word/PDF 导出依赖的 `docx` 与 `export`），在 `@quirekit/ofd-editor-core` 声明并校验 `ofd` 产品线，并在 `@quirekit/ofd-editor-view` 挂载与 Classic 一致的界面评估水印与右下角徽标；本地开发环境或通过 `setQuireKitLicense()` 配置有效授权码后自动隐藏。

- Publish the compiled OFD workspace, add live Simplified Chinese and English switching to OFD and PPTX, and verify the dedicated PPTX commercial entitlement. Include the workbook packages that the Sheets editor needs to install from npm.

  发布 OFD 工作台编译包，支持 OFD 和 PPTX 在简体中文与英文之间即时切换，并校验独立的 PPTX 商业授权。将 Excel 表格编辑器在 npm 安装所需的工作簿依赖纳入公开发布范围。

- Add Simplified Chinese and English to QuireKit Sheets, with live language switching, commercial `sheets` licensing, and a compiled browser integration package.

  QuireKit 表格新增简体中文和英文界面、运行时切换、`sheets` 商业授权和可嵌入浏览器的编译包。

## 0.2.1

## 0.2.0

## 0.1.0

### Patch Changes

- Correct the README: the package is installed from npm with `pnpm add @quirekit/license`, not referenced as a private workspace package.

  修正说明文档：本包通过 `pnpm add @quirekit/license` 从 npm 安装，不是仓库内的私有包。

## 0.0.3

## 0.0.2
