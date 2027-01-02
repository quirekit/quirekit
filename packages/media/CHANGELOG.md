# @quirekit/media

## 0.5.4

### Patch Changes

- Picture compression now skips SVG pictures, animated PNGs and diagrams with embedded editing data. Ordinary images keep their crop.

  图片压缩会跳过 SVG、动画 PNG 和包含编辑源数据的图示。普通图片保留裁剪范围。

## 0.5.3

## 0.5.2

## 0.5.1

### Patch Changes

- Read original pixel dimensions from embedded PNG, JPEG and GIF files when reopening DOCX pictures, including cropped or scaled images.

  重新打开 DOCX 时，按嵌入的 PNG、JPEG 和 GIF 文件读取原始像素尺寸，裁剪或缩放后的图片也保留原图尺寸。

## 0.5.0

## 0.4.0

## 0.3.3

## 0.3.2

## 0.3.1

## 0.3.0

## 0.2.1

## 0.2.0

### Patch Changes

- `embedQuireMediaEditableSource` and `extractQuireMediaEditableSource` keep an editor's source inside its own PNG rendering, the format Classic pictures already use, so presentation and document hosts read the same pictures and drawings stay editable when copied between them.

  新增 `embedQuireMediaEditableSource` 与 `extractQuireMediaEditableSource`：把编辑器的源数据存进它自己的 PNG 渲染图里，与 Classic 图片沿用同一格式，演示稿与文档宿主读取同一种图片，图形在两者之间复制后仍可编辑。

## 0.1.0

### Patch Changes

- Keep lists and pictures when Classic content is pasted into other applications. Copied HTML writes numbered paragraphs as nested `ol`/`ul` lists with start values and list styles, and with Word's `mso-list` references and `@list` definitions, so Word keeps levels, number formats, number text and start values; copied pictures carry their image data as a `data:` address sized in pixels and points. Extensions rewrite copied HTML through the new `quireClipboardHtml` editor prop, and `WordPictureClipboardHtml` writes pictures with the instance media resolver. A media resolver chain now answers synchronously while all of its resolvers do.

  Classic 内容粘贴到其他应用时保留列表与图片。复制的 HTML 把编号段落写成嵌套的 `ol`/`ul`（带起始值与列表样式），并带 Word 的 `mso-list` 引用和 `@list` 定义，Word 粘贴后保留级别、编号格式、编号文字与起始值；复制的图片以 `data:` 地址带上图片数据，并写明像素与磅尺寸。扩展通过新的编辑器属性 `quireClipboardHtml` 改写复制的 HTML，`WordPictureClipboardHtml` 用实例的媒体解析器写出图片。媒体解析链在各解析器都同步返回时同步返回。

- Display embedded GIF pictures from Word documents and preserve their original bytes, sizes, and links when saving DOCX. Classic PDF and OFD exports render a static frame of each GIF.

  显示 Word 文档内嵌的 GIF 图片，保存 DOCX 时保留原始字节、尺寸和链接。Classic 导出 PDF 和 OFD 时使用 GIF 的静态帧。

- Fix Classic production ruler styles, SVG formula images in PDF, derived fields in protected documents, page-relative picture wrapping and body dragging, HTML list paste with atomic numbering resources, reset-crop action availability, viewport stability while editing picture dimensions, OFD link fragment ranges and per-command font fallback order, and title-cased English spelling suggestions. Keep inherited Word paragraph metrics stable across DOCX/DOTX round trips, share neutral placement geometry through Layout, and preserve rich-paste transform order.

  修复 Classic 生产标尺样式、PDF 中的 SVG 公式、受保护文档的派生域显示、页面相对图片环绕与主体拖动、带原子编号资源的 HTML 列表粘贴、重置裁剪动作可用性、图片尺寸编辑时的视口稳定性、OFD 链接片段范围与逐命令字体兜底顺序，以及英文首字母大写词的拼写建议。继承 Word 段落指标在 DOCX/DOTX 往返中保持一致，中立放置几何统一归于 Layout，富文本粘贴转换保持既有顺序。

- Accept GIF, WebP, AVIF, BMP and SVG when inserting or replacing a picture in Classic. The picture preview plays GIFs and DOCX saves their original bytes. WebP, AVIF, BMP and SVG are stored as PNG with decoded transparency, and preview downloads use the stored format's file name.

  Classic 插入和替换图片支持 GIF、WebP、AVIF、BMP 和 SVG。GIF 在图片预览中播放，DOCX 保留原始动图。WebP、AVIF、BMP 和 SVG 转存为保留透明度的 PNG，预览下载使用对应存储格式的文件名。

- Media assets gain a `file` kind for opaque bytes of any type. Classic hosts that save such assets with the document can list `file` in `persistedKinds`; imported Word documents then keep embedded fonts and other preserved binaries in the asset repository instead of inside the document JSON, and export restores them unchanged. Hosts that do not declare it keep the current inline behavior.

  媒体资源新增 `file` 种类，承载任意类型的二进制。随文档保存这类资源的 Classic 宿主可在 `persistedKinds` 中声明 `file`，此后导入的 Word 文档会把内嵌字体等保留的二进制放进资源仓库而不是文档 JSON，导出时原样恢复。未声明的宿主保持现有的内联行为。

- Add the QuireKit document package (`.qdoc`): a zip holding a manifest, the document JSON and the raw bytes of every asset the document references, with no asset folder when there are none. `@quirekit/media` reads and writes packages without an editor, and Classic offers it next to QuireKit JSON in the import and export menus; importing gives every asset a fresh host identity and accepts the assets only after the document is written.

  新增 QuireKit 文档包（`.qdoc`）：一个 zip，包含清单、文档 JSON 和文档引用的全部资源原始字节，没有资源时不含资源目录。`@quirekit/media` 不依赖编辑器即可读写文档包；Classic 在导入、导出菜单中与 QuireKit JSON 并列提供。导入时每个资源使用宿主分配的新编号，文档写入成功后才接受这些资源。

## 0.0.3

## 0.0.2
