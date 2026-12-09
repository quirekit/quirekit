# @quirekit/license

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
