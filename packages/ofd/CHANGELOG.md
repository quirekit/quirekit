# @quirekit/ofd

## 0.5.4

### Patch Changes

- Keep the original layout when first editing an imported OFD and reduce the pause when saving text with a new font. Text outlines follow typing and return to their original size on undo.

  首次编辑导入的 OFD 时保留原有版式，减少首次嵌入字体时切换编辑区域的停顿。文字区边框随输入同步更新，撤销后恢复原有边界。

## 0.5.3

## 0.5.2

## 0.5.1

### Patch Changes

- Report whether a signature protects its declared signature list. Signing preflight now detects a final signature even when the producer uses a custom index path or relative references.

  验签结果标明签名是否保护文件中声明的签名列表。即使制作者使用自定义列表路径或相对引用，签署预检也能识别禁止继续加签的有效签名。

- Preserve literal backslashes before hexadecimal digits and carriage returns when creating OFD files. Count escaped surrogate pairs as a single character when validating text positions.

  新建 OFD 文件时保留十六进制数字前的反斜杠和回车符。校验文字定位时，将转义的代理对按一个字符计数。

- Reject OFD member names containing a null character or exceeding the ZIP filename byte limit before writing a package.

  写入 OFD 前检查包内文件名，拒绝含空字符或超出 ZIP 文件名字节上限的名称。

- Removing an empty OFD page now clears its stored content box and keeps the margins of other pages intact. A page targeted by a drawing or a template action stays in the document so that the link keeps working.

  删除 OFD 空白页时会清除该页的正文区域记录，并保留其他页面的页边距。其他页面的图元或模板动作仍指向该页时，会阻止删除，避免链接失效。

- Check attachment transfers against the original OFD file reference and preserve bound text objects when regrouping lines for archiving.

  OFD 归档时核对移出清单与原附件的实际文件路径，按行整理文字时保留编辑记录引用的图元。

- Reading text with many individually positioned runs now counts each run once. Glyph positioning rejects overlapping assignments and non-finite coordinates.

  读取含大量独立定位文字段的 OFD 时，每段只统计一次字符数。字形定位会拒绝重叠的映射和非有限坐标。

## 0.5.0

### Patch Changes

- Reuse measurements for the bundled regular and bold Simplified Chinese fonts after OFD embedding. Reopening page fields no longer requires a second copy of the same font. Subsets still require an exact match.

  OFD 嵌入内置简体中文常规体和粗体后可复用原有度量，重新打开页码域时无需重复嵌入字体。子集字体仍须精确匹配。

- PDF and OFD export draw the gradients, patterns, shadows and compound outlines of shapes, and the gradients, outlines and shadows of WordArt text. Hollow text no longer disappears. The text stays selectable and searchable.

  导出 PDF 和 OFD 时，形状的渐变、图案、阴影和双线、三线轮廓，以及艺术字的渐变、轮廓和阴影都会画出来，空心字不再消失；文字仍可选中和搜索。

- Check the actual outline behind each glyph selected for OFD-A export and verification. Report a missing glyph even when its ID remains in a sparse font or also represents a space. Keep verified spaces and visible zero-advance marks.

  导出和复核 OFD-A 时检查用字对应的实际轮廓，识别稀疏字库空槽和可见字符误用空格字形的问题。保留有字宽依据的空格和有轮廓的零宽组合附标。

- Archive incomplete static TrueType fonts when every missing character mapping can be proved from explicit OFD glyph choices. Record any newly generated cmap and post tables, preserve existing glyphs and embedding restrictions, and keep receipt checks independent of conversion.

  静态 TrueType 字库缺少字符映射时，可按 OFD 明确指定且一一对应的字形生成副本子集。报告列明新生成的 cmap 和 post 表，保留原字形并执行嵌入限制。接收复验仍直接检查交付字节。

- OFD-A export can now embed the verified built-in regular font for documents that declare Noto Sans Hans. The exporter checks the complete font's identity and preserves the original font declaration and text positions.

  导出 OFD-A 时，声明为 Noto Sans Hans 的文档可以补嵌已核验的内置常规字体。导出器核对完整字库的身份，保留原字体声明和文字位置。

- Preserve a verified full-area internal jump in its original Link annotation when archiving OFD files. Explain whether the source forbids export or has permission settings that need review.

  归档时保留已有链接注释内覆盖整框且目标明确的跳转，保持原有外观与点击范围。分别说明原件禁止导出、设置有效期和权限项需要核实的情况。

- OFD-A export now preserves a graphic's rectangular activation area and internal destination in a read-only Link annotation while removing external actions. If the area cannot be represented exactly, export identifies the affected graphic and stops.

  导出 OFD-A 时，图元内跳转的矩形点击范围和目标位置会保存在只读链接注释中，外部动作将被移除。无法准确保留点击范围时，导出会指出相关图元并停止。

- Read the entire OFD encryption mapping document before deciding whether it needs authenticated decryption. Archival export now handles both encrypted data starting with an XML delimiter and clear mappings with a long prologue.

  归档时根据完整的明密文映射表判断是否需要调用授权解密服务。密文碰巧以 XML 标记开头或明文表前有较长空白时，也能正确处理。

- Merge OFD outlines, bookmarks, page destinations and static annotations without crossing document boundaries. Keep separately filed management marks and report missing annotation sources. Use the standard XML prefix in archive copies.

  OFD 归档合并时按原文档解析大纲、书签、页面跳转与静态注释，避免同名目标串页。保留单独存放的管理章和页码，定位缺失的注释文件，并在归档副本使用标准 XML 前缀。

- Keep full-page images at their original coordinates when they extend past the right or bottom edge. Verify supported ICC v2 display profiles embedded in PNG images, including seals, while retaining their original colours and rejecting unverified or extra data.

  整页图像超出纸张右侧或底边时，按实际覆盖范围分离背景并保留坐标。核验 PNG 图像和印章中受支持的 ICC v2 显示配置，保留原颜色，拦截无法核对的配置或额外数据。

- Keep image crops aligned when the image transform is implicit. Preserve verified repeated illustrations during OFD-A export and check inline image evidence for each placement, even when pages reuse the same resource.

  修复省略图片变换矩阵时的裁剪位置。OFD-A 导出保留可核实的重复插图，跨页复用同一资源时逐个核实行内图片的归属。

- Keep attachments in document order when combining OFD files with multiple document roots. Check the signed pages separately from appended attachment pages. Validate existing link destinations before combining documents so an unrelated bookmark or a newly assigned page number cannot turn a broken link into a jump to another document.

  合并含有多个文档的 OFD 时，按文档顺序处理附件，分别复核带签正文和追加的附件页。合并前按原文档核对已有链接，防止其他文档的同名书签或新分配的页号使失效链接跳到错误页面。

- Merge supported signed OFD documents into a single static archive. Recheck stamp placement and original signing details on the delivered pages and distinguish identical signature IDs by original document in the archive panel.

  支持将可核验的带签多文档 OFD 合并为单份静态归档副本。按交付页面复核章位及原始签署信息，归档面板按原文档区分同号签名。

- Preserve the original annotation timestamp when converting supported date-time values to OFD-A dates. Reorder page declarations without changing template paint order. Report missing image paths and stop archiving instead of selecting another image by filename.

  归档时将可核实的注释时间转换为标准日期，保留完整原值，并在整理页面声明时保持模板绘制顺序。图像声明地址缺失时报告具体位置并停止归档，防止误用同名图像。

- OFD-A export checks each placement of shared template text, preserves producer identifiers in archive notes and recognizes repeated margin images. Extra crop rectangles are removed only when both standard boxes agree with them.

  OFD-A 导出逐页核对模板文字，在附注中保留生成软件标识，并识别跨页复用的页眉页脚图像。额外的裁切框仅在与物理框和应用框完全一致时移除。

- OFD archive checks now inspect the original text attachment bytes, including UTF-16 and declared GB 18030, and report XML that needs external content. Export can remove verified JPEG comments and PNG text from images and covers without recompressing the image.

  OFD 归档按实际字节核验文本附件，支持 UTF-16 和明确声明的 GB 18030，并提示依赖外部内容的 XML。图像和封面可在不重新压缩像素的情况下移除经核验的 JPEG 注释与 PNG 文本块。

- OFD attachments now keep fractional seconds and time zone offsets in creation and modification times. The writer accepts midnight written as 24:00:00 and continues to expand a bare date to midnight without a time zone.

  OFD 附件写出时保留创建时间和修改时间的小数秒与时区偏移，支持用 24:00:00 表示次日零点。仅提供日期时仍补为当天零点，不添加时区。

- Keep the bundled Noto Sans Hans regular and bold glyphs readable in viewers that use CID lookups for OpenType CFF fonts, including archived copies.

  修复内置 Noto Sans Hans 常规和粗体在部分按 CID 查找字形的阅读器中显示为错字或方框的问题，同时覆盖归档副本。

- Keep compressed or stretched PDF lettering at its intended width in OFD, with independent glyph scaling and positioning. When an external edit invalidates an OFD body record, Word export uses the current page text in editable text boxes and reports the loss of paragraph structure. Deleted text stays deleted.

  PDF 转 OFD 时保留压缩或拉伸后的字形宽度，独立处理横向缩放与文字定位。外部编辑使 OFD 正文记录失效时，导出 Word 会将当前页面文字转为可编辑的定位文本框，报告无法保留的段落结构，并避免恢复已删除文字。

- Assign a UUID once when creating an OFD document and keep it stable across edits and saves. When the original has a blank or missing identifier, record a new one only on the generated archival copy. Report malformed nonempty identifiers during validation.

  新建 OFD 时分配一次 UUID，后续编辑和保存沿用同一标识。原件文件标识缺失或为空时，仅给生成的归档副本分配新标识并记录来源。校验时报告格式错误的非空标识。

- Copy editable image and composite drawings within their original page and parent, retaining native resources, transforms and clipping. Refuse missing resources and unsafe nested identities.

  支持在原页和同一父节点内复制可编辑的图片与复合图元，保留原生资源、变换和裁剪。资源缺失或会重复嵌套标识时拒绝复制。

- Read free-form and lattice Gouraud gradients on OFD paths and text. The SVG viewer displays fills and strokes with their original clipping and accepts both spellings of lattice shading without rewriting the file. PDF and Word conversion report unsupported mesh paint.

  OFD 支持读取路径和文字的高洛德及网格高洛德渐变。SVG 阅读视图按原裁剪范围显示填充和勾边，兼容网格渐变的两种拼写并保留原件。转为 PDF 或 Word 时会报告无法保留的渐变。

- Embed audio and video in OFD files and follow document, page and graphic actions in the editor. Playback uses local resources and browser codecs. Archive reading disables playback.

  支持在 OFD 文件中嵌入音视频，编辑器按文档、页面和图元动作的顺序导航或播放。媒体使用包内资源和浏览器解码能力，归档阅读禁用播放。

- Align OFD text measurements, caret positions and selections with the glyphs shown when a text run omits both displacement lists. OFD-A export and validation now flag ambiguous spacing, including in stamp appearances, before any glyph can be lost to a tighter boundary.

  OFD 文字同时省略两个方向的位移时，墨迹测量、光标和选区跟随实际显示的字形。OFD-A 导出和接收检查会提示正文、章图等位置的字距歧义，避免收紧外框时裁掉后续文字。

- Bind official document fields to OFD text across pages. Read both tag-list dialects, protect drawing references during edits, and preserve verified self-contained tags and mapped metadata in archival copies.

  支持跨页标引公文文字、兼容两种标引列表并防止编辑后引用悬空。归档副本保留核验过的自包含标引，转换公文元数据，并提示需要明确的密级和著录冲突。

- OFD-A export can now tighten text frames that contain partial one-to-one glyph substitutions while preserving the original mappings, characters and page positions. Saving an OFD also distinguishes explicit zero spacing from omitted spacing so reopening a document preserves the intended layout.

  导出 OFD-A 时，局部指定了一一对应字形的文字可以随外框调整原点，保留原映射、文字和页面落点。保存 OFD 时会区分显式零位移与省略字距，避免重新打开后排布改变。

- Write each explicit glyph mapping immediately before its own OFD text run, with positions counted in Unicode characters from that run. Preserve unambiguous legacy mappings when archiving, and reject overlapping mappings or indivisible substitutions across runs when writing.

  将显式字形映射写在所属的 OFD 文字段之前，按段内 Unicode 字符位置计数。归档时保留可唯一还原的旧版映射，写出时拦截相互重叠的映射和无法跨段拆分的字形变换。

- Exporting to OFD no longer fails when a page contains many `<`, `>` or `&` characters, as in HTML or code samples. Package checks now bound entity expansion by each XML file's own size, so such files from other producers also open.

  页面里含大量 `<`、`>`、`&`（如 HTML 或代码示例）时，导出 OFD 不再整份失败。包校验改为按每个 XML 文件自身大小限制实体展开，别人生成的这类文件也能打开。

- Allow OFD-A conversion to retire a structurally complete signature even when the original fails verification or its certificate is untrusted. Preserve the original result and check the signing details and existing appearances before creating static annotations. Explicit signature retention still requires full verification.

  OFD-A 默认转换允许移除结构完整的签名，即使原件验签未通过或证书不受信任。保留原件的实际验签结果，核对签署属性和已有外观后生成静态注释。显式申请保留签名仍须通过完整核验。

- Convert supported single-page OFD seal pictures into read-only stamp annotations. Preserve positioned lettering, explicit glyphs, solid colours, scaled placements and rectangular clipping. Archiving stops when the original colours or required fonts cannot be verified.

  归档时可将受支持的单页 OFD 章图转为只读签章注释，保留文字定位、指定字形、实色、缩放和矩形裁切。无法核实原章图的颜色或所需字体时停止导出并说明原因。

- Keep page images associated with video actions when producing an OFD-A archive and check their resource and placement against the final copy.

  生成 OFD-A 时保留页面中的视频封面，在交付副本中核对图像资源和位置，避免把正文封面误判为扫描页。

- OFD-A export can preserve a single-page OFD seal made of native solid paths at its original scale as a read-only stamp. The final copy is checked against the original drawing. When the appearance depends on local fonts or unsupported effects, the report identifies the affected signature file.

  OFD-A 导出可将原尺寸、单页、纯实色路径的 OFD 章图保留为只读印章注释，并从最终副本复核原有图形。遇到依赖本机字体或暂不支持的绘制效果时，报告指出具体的签章文件。

- Open versioned OFD documents read-only, select the default or a named revision, and preserve the original bytes. OFD-A export can supply an unambiguous missing document root in the copy and checks every revision and shared file before delivery.

  支持只读打开含版本记录的 OFD，读取默认或指定版本并保留原件字节。导出 OFD-A 时可在副本中补齐唯一可确定的文档入口，交付前逐版核验并比对共用文件。

- Hosts can send one approved OFD and seal placement to a whole-document signing service. The editor verifies the returned signature, signer certificate, protected content and placement before accepting the result.

  宿主可将一份获批的 OFD 和一个章位交给整件签署服务。编辑器核对回件签名、签署人证书、受保护内容和章位，通过后才接收签署件。

- Use the same file menu and bookmark commands in the Vue and React PDF editors. React supports print settings, file exports, attachments, metadata and page actions. OFD font subsetting loads the packaged resource first in standalone builds.

  Vue 与 React PDF 编辑器共用文件菜单和书签命令。React 支持打印设置、文件导出、附件、文档属性和页面操作。独立构建中，OFD 字体子集优先读取随包资源。

## 0.4.0

### Patch Changes

- Archive static image and text enclosures, verify document and photo metadata separately, and process encrypted entries through an authorized decryptor before conversion.

  支持静态图像和文本附件归档，分别核对文书与照片元数据。转换前按明密文清单调用授权解密组件，保留密文原件。

- OFD-A export can retain eligible signatures when the host provides evidence and the final file still verifies. The editor appends supported PDF, Word, OFD and image attachments as pages and delivers extracted media alongside the copy in the combined package. Supported extension effects become static page content.

  OFD-A 导出支持在宿主提供证明且副本复验通过时保留原签名。编辑器可将支持的 PDF、Word、OFD 和图片附件追加到正文后，移出的音视频随组合归档包交付。可核实的扩展外观会固化为静态页面内容。

- Strict OFD-A export can embed an authorized matching font, retain verified watermark appearances, and check compatible legacy entries against the 2016 format. The editor accepts a local font for the current export without changing the original.

  严格导出 OFD-A 时可补嵌获授权的同名字体、固化经核对的水印外观，并按 2016 版格式复验兼容的旧入口。编辑器允许为本次导出选择本地字体，保持原件不变。

- Check archival resource placement, character mappings and ICC profiles. Share repeated paint and page assets when safe, keep table bindings and repeated metadata intact, and record removed actions without their external targets.

  核对归档资源位置、用字映射和 ICC 配置。在不改变外观及标引的前提下复用绘制参数与页资源，保留表格归属和重复元数据，记录移除动作的摘要并省去外部目标。

- Archive full-page scans with recognition text, verify transformed clipping and stroked text, and convert supported still images locally with independent PNG checks.

  归档整页扫描图与识别文字，核对带变换的裁剪及描边文字，在本地转换受支持的静态图像并独立复核 PNG。

- Check received OFD-A files independently in the archive panel. Management systems can append separate stamp and page number annotations to eligible copies, with validation before and after the operation.

  归档面板可以独立核验收到的 OFD-A 文件。管理系统可为符合条件的副本分文件追加管理章和页码，追加前后均会核验。

- Merge independent documents in order and preserve checked revision inventories without changing historical files. Normalize neutral page blocks and accept verified vector appearances.

  归档时按顺序合并独立文档，逐项核对版本清单并保留历史文件原字节。展开无独立显示属性的页面块，支持已核实的矢量外观。

- Reopen a converted OFD-A copy to read the original signing records in Document information. Use the original file for verification. Strict export now removes supported audio and video playback while keeping digest notes, retains supported TXT and XML attachments, and recognizes more illustrated pages and full-page scans.

  重新打开转换后的 OFD-A 副本，可在“文档信息”的“归档”页查看原件签署记录。验签仍使用带签原件。严格导出会移除受支持的音视频资源和播放动作并留下摘要，保留可核验的 TXT 和 XML 附件，同时支持更多图文混排页和整页扫描图。

- The OFD editor can now export a checked OFD-A copy of supported signed documents. Verified signature details and visible stamps are preserved as static content. Choose the combined ZIP to keep the signed original and its verification report alongside the copy. Conversion also handles internal drawing links, more embedded fonts and indexed PNG stamps.

  OFD 编辑器现在可为受支持的带签文档导出经过核验的 OFD-A 副本，保留已验证的签署信息和静态签章外观。选择“两者都要”可同时取得带签原件、验签报告和归档副本。转换还支持图元内跳转、更多嵌入字型以及使用索引色 PNG 的印章。

- Preserve visible glyph positions and paragraph, header and footer associations when exporting supported OFD-A documents. Reopening an identical recent export in the same editor session shows its verification results. Changed files still require independent checks.

  导出 OFD-A 时保留可核验的文字可见位置和段落、页眉、页脚归属。同一编辑器会话重新打开与近期导出副本完全一致的文件时，可查看导出核验结果。文件有改动时仍需独立检查。

- A table that opens a page stays editable in exported OFD instead of being kept only as drawings. The OFD grid insertion can now place a grid before its anchor.

  位于页面最上方的表格在导出的 OFD 中仍可编辑，不再只按原样保留为图形。OFD 插入表格网格时可以放在锚点之前。

## 0.3.3

## 0.3.2

## 0.3.1

## 0.3.0

### Patch Changes

- Export PDF, OFD, editable Word tables, and images from the workbook File menu. OFD shares PDF pagination and uses the bundled font subsetting asset in browser builds.

  从工作簿文件菜单导出 PDF、OFD、可编辑的 Word 表格和图片。OFD 复用 PDF 分页，并在浏览器构建中使用随包提供的字体子集资源。

## 0.2.1

## 0.2.0

## 0.1.0

### Patch Changes

- Measure positioned text outline bounds, produce archival TrueType subsets with original hinting and glyph names, and check raster cover images during archive preflight.

  核验定位文字的墨迹外框，生成保留提示指令及字形名称的归档 TrueType 子集，并在归档预检中核对封面图像。

- Expose appendix A conformance checks for OFD-A and compare complete inherited page areas during archive preflight.

  提供 OFD-A 的附录 A 符合性核验，归档预检按继承后生效的完整页面区域进行比较。

- Text in Classic's editable OFD exports no longer jumps when it is edited in the OFD editor: one-line paragraphs keep the line height Classic laid them out with, and the first line of every region, table cell and header is placed where Classic drew it, so editing moves text by less than a tenth of a millimetre. Typing into an empty table cell starts on its row's baseline. The OFD source's font evidence now reports the font's ascent and descent.

  Classic 可编辑 OFD 导出的文字在 OFD 编辑器里编辑时不再跳动：单行段落保留 Classic 排版时的行高，每个正文区域、表格单元格和页眉的首行都放在 Classic 画出的位置，编辑后文字位移不到 0.1 毫米。在空单元格里输入的文字与同行对齐。OFD 源文档的字体信息新增字体的上升部与下降部。

- Paragraphs in Classic's editable OFD exports can now be edited in the OFD editor instead of being reported as changed by another program: the spaces justified lines leave out at a wrap are drawn at the line end, each page gets a ContentBox equal to Classic's body area so headers and footers no longer block the body, and body regions carry their own color, font and weight for paragraphs to inherit. Synthetic italics keep their slanted ink inside the text boundary, using the slant the new `ofdSyntheticItalicSlant` export shares with the ink check.

  Classic 可编辑 OFD 导出的段落现在可以在 OFD 编辑器里编辑，不再被判为“已被其他程序修改”：两端对齐时换行处省略的空格补画在行尾；每页写入与 Classic 版心一致的 ContentBox，页眉页脚不再挡住正文；正文区域带有自己的颜色、字体和字重供段落继承。合成斜体的倾斜墨迹保持在文字边界内，倾斜量由新导出的 `ofdSyntheticItalicSlant` 与墨迹检查共用。

- Prepare independent OFD-A structure candidates with clause-level evidence, preserve valid internal navigation and referenced resources, and detect protected source packages before rewriting.

  整理独立的 OFD-A 归档候选，按条款记录改写和阻塞原因，保留有效的文档内跳转和引用资源，并在改写前识别受保护的原件。

- Add a medical document API for issuing and verifying signed OFD-H records, searchable scanned pages, clinical attachments and PACS links. Preserve signed originals across addenda, corrections, patient collections and archival receipts. Opening OFD-H now protects the original from editing even when a signature is missing or damaged.

  新增医疗版式文档接口，支持 OFD-H 签发与核验、可检索扫描件、临床附件及 PACS 跳转。加注、更正、患者文档集和归档回执保留已签原件。打开缺签或签名损坏的 OFD-H 时也会保护原件。

- Normalize verified redundant and zero-area clipping regions when preparing OFD-A candidates.

  整理 OFD-A 归档候选中经几何验证的冗余裁剪区和零面积裁剪区。

- The OFD writer now puts a drawing's `Actions` first, before its clips, colours and data, as `CT_GraphicUnit` in GB/T 33190 requires. They were written last on text, path, image and composite objects, which strict readers can refuse. Actions written in the earlier position still read.

  OFD 写出器把图元的 `Actions` 改为放在最前，位于裁剪区、颜色与数据之前，符合 GB/T 33190 中 `CT_GraphicUnit` 的要求。此前文字、路径、图像和复合对象都把它写在最后，严格的阅读器可能拒收。按旧位置写出的动作仍可读取。

- The OFD editor can turn the body text of a file drawn glyph by glyph by another program into editable paragraphs: clicking such text offers to recognize the whole body, which keeps every page's content and glyph positions, after which paragraphs rewrap, push later text down and add pages as needed. Tables, forms, pictures and headers stay as drawn. Paragraph formats read from drawings are shared with Classic OFD export.

  OFD 编辑器可以把其他程序逐字绘制的文件正文识别为可编辑段落：点击这类文字时会提示识别全文，识别后各页内容与字位保持不变，之后段落可自动换行、后文让位并按需增页。表格、表单、图片和页眉页脚保持原样。从绘制推算段落格式的逻辑与 Classic 导出 OFD 共用。

- Annotations written through the preservation entry now follow the appendix A schema. The annotation list and per-page annotation files it creates, the entries it adds to them and the `Annotations` reference in `Document.xml` use the `ofd` namespace prefix that GB/T 33190 clause 7.1 requires; new elements in files that use the default namespace declare the prefix themselves, so existing content is not rewritten. A new `Annotations` reference is placed before `Attachments`, as `Document.xsd` orders them, instead of after it in documents without custom tags.

  通过保真修改入口写出的批注改为符合附录 A 的 Schema：新建的批注列表与分页批注文件、追加的条目，以及 `Document.xml` 中的 `Annotations` 引用，使用 GB/T 33190 第 7.1 条要求的 `ofd` 命名空间前缀；在使用默认命名空间的文件中新增的元素自行声明前缀，已有内容不被重写。新增的 `Annotations` 引用按 `Document.xsd` 的次序放在 `Attachments` 之前，不再在没有自定义标引的文档中排到它后面。

- Text annotations: `edit-annotations` writes text objects in annotation appearances, in a font the document has; the `addAnnotation` command embeds the face when needed and `updateAnnotation` re-lays out changed text; `EditorView.layoutAnnotationText` breaks the text to the box width, and the drawing tool draws the text box.

  文字批注：`edit-annotations` 可在批注外观中写文字对象，字体须是文档已有的资源；`addAnnotation` 命令按需嵌入字体，`updateAnnotation` 可改写文字后重新排版；`EditorView.layoutAnnotationText` 按框宽折行，绘制工具可拖出文字框。

- Scenes now draw the standard page annotations of an OFD file, such as watermarks, stamps and highlights, above the page content. They are read-only, hidden annotations are skipped, and each annotation's type, creator, remark and print flag is available on its scene group.

  场景现在会把 OFD 文件里的标准页面批注（水印、印章、高亮等）绘制在页面内容之上。批注只读，隐藏的批注不绘制；每条批注的类型、作者、备注和打印标志可从对应的场景组读取。

- Committing text applies its changes to the document once: a revision that applies a change list it applied a moment ago, with more structure added, continues from that result instead of starting over.

  提交文字时同一批改动只应用一次：刚应用过的改动列表再加上结构改动重新提交时，从上次的结果继续，不再从头应用。

- `OFDSourceDocument.inspectArchive()` checks a package against the long-term preservation rules of GB/T 42133-2022 (OFD-A): each required item reports pass, fail or unverified with its clause, the handling and the parts involved; recommendations and items that need evidence outside the file are reported apart, and an undeclared document reports "not archived" rather than a failure.

  `OFDSourceDocument.inspectArchive()` 按 GB/T 42133-2022（OFD-A）长期保存规则检查文件包：每条必做项给出通过、不通过或未验证，附条款号、处理办法与涉及的部件；建议项与需要文件外证据的项单独列出，未声明归档的文档报告“未归档”，不算不通过。

- Expose the source DocType declaration and keep OFD-A archives read-only across object, page, resource and custom-data changes. Editor command preflight and execution respect this restriction even when the host requests editing; selection and byte-identical saving remain available. Ordinary OFD remains editable, and the archive declaration is not treated as proof of conformance.

  暴露源文件的 DocType 声明，并对 OFD-A 归档文件的对象、页面、资源和自定义数据修改统一施加只读限制。即使宿主请求编辑，命令预检与执行仍遵循此限制；选择与原字节保存继续可用。普通 OFD 保持可编辑，归档声明不被当作合规验证证明。

- The archive check's self-containment item (GB/T 42133 6.1) now follows every file location GB/T 33190 defines — resources, fonts, images and other media, colour profiles, annotations, attachments, custom data, extensions, signatures, seals, signed values and versions — and reports each one that names a file missing from the package.

  归档检查的“文件自包含”一项（GB/T 42133 6.1）现在逐个核对 GB/T 33190 规定的全部文件位置：资源、字体、图像等多媒体、颜色配置、注释、附件、自定义数据、扩展、签名、印章、签名值与版本，指向包内不存在的文件时逐处报告。

- Trace package entries from OFD.xml in the archive check and report inaccessible or disconnected parts. Locate native clipping, text boundaries and explicit image interpolation that need archive preparation.

  归档检查从 OFD.xml 追踪包内引用，报告不可读或未连接的部件，并定位待核实的裁剪、文字外框和图像插值设置。

- Attachments written by the OFD writer now get identifiers such as `Attachment12` instead of bare numbers, since `Attachment@ID` is an `xs:ID` and must be an NCName in GB/T 33190; `GotoA@AttachID` follows. Packages with numeric attachment identifiers still verify.

  OFD 写出器为附件分配 `Attachment12` 这样的标识，不再使用纯数字：GB/T 33190 中 `Attachment@ID` 的类型是 `xs:ID`，必须是 NCName；`GotoA@AttachID` 随之一致。使用数字附件标识的已有文件仍能通过校验。

- `OFDSourceDocument` lists the attachments of its documents (`attachments`) with their declared name, format, dates, size and visibility, and reads an attached file (`readAttachment`).

  `OFDSourceDocument` 可以列出文档的附件（`attachments`），包括声明的名称、格式、日期、大小与是否显示，并能取出附件文件（`readAttachment`）。

- Add native image and fixed-table insertion, persistent editable table-cell paragraphs, text-first pointer ownership and draft toolbar history. Preserve ordered structural transactions and arbitrary JSON business payloads through standard OFD resources and CustomTags.

  新增原生图片和基础表格插入、可持久化编辑的单元格段落、正文优先指针交互和草稿工具栏历史。通过标准 OFD 资源与 CustomTags 保证顺序结构事务和任意 JSON 业务文本的往返保存。

- Axial and radial gradients now display on fills, strokes and text, including segment positions, extension, repeating and reflecting gradients and elliptical radial gradients, instead of being left out.

  轴向与径向渐变现在能在填充、描边和文字上显示，包括渐变段位置、两端延伸、重复与反射渐变以及椭圆径向渐变，不再被跳过。

- Read UTF-16 XML parts and validate declared GB 18030 parts in the conformance checker. Keep original bytes for unchanged parts and encode rewritten XML as UTF-8.

  支持读取 UTF-16 XML 部件，并校验声明为 GB 18030 的 XML。未修改的部件保留原字节，改写后的 XML 使用 UTF-8。

- Applying many consecutive object moves now writes and reads each page once, and custom-data updates no longer re-parse the tag list or the payload just written, which shortens edits that reflow a long document.

  连续的对象移动现在每页只写入、读取一次，写私有记录时也不再重复解析记录索引和刚写入的内容，长文档全文顺延的编辑因此更快。

- Render Windows RLE4 and RLE8 BMP resources while preserving their original bytes when saving an edited OFD.

  支持显示 Windows RLE4、RLE8 压缩的 BMP 资源，编辑保存时保留原图字节。

- A body paragraph divided across pages now behaves as one paragraph. Editing any piece lays the whole paragraph out again and divides it anew, paragraph formatting set on one piece applies to all pieces, list items are numbered once, `readOFDBodyItems` lists the paragraph as one item with its `pieces`, and shading and borders draw one open box across pages as Classic does. Configure the Body extension with `measure` (for example `EditorView.measureTextFlow`) to enable this. Link actions and underlines follow their lines onto the next page, and the new `OFDSourceDocument.readTextActions` reads a text drawing's click actions.

  跨页拆开的正文段落现在作为一个段落处理：编辑任一片段都会整段重排并重新拆分，在某一片段设置的段落格式作用于全部片段，列表项只编号一次，`readOFDBodyItems` 把它列为带 `pieces` 的一项，底纹与边框按 Classic 的方式画成跨页开口框。为 Body 扩展配置 `measure`（如 `EditorView.measureTextFlow`）即可启用。链接动作与下划线随所在行移到下一页；新增 `OFDSourceDocument.readTextActions` 读取文字对象的点击动作。

- Add source-derived fixed-layout scenes and a framework-independent SVG editor view. Resolve page resources, templates, paths, positioned text, glyph mappings and basic raster content, with explicit compatibility diagnostics. Support selection, transient dragging with one undoable commit, physical zoom, embedded-font text placement, and complete mounted resource cleanup.

  新增源文档固定版式场景和框架无关的 SVG 编辑视图。解析页面资源、模板、路径、定位文字、字形映射与基础图片内容，并提供明确的兼容诊断。支持对象选择、预览后一次提交的拖动、物理缩放、嵌入字体文字定位，以及完整的挂载资源清理。

- The OFD writer no longer writes `TransFlag` on `Clips`, an attribute GB/T 33190-2016 does not define. Clips stay in the object's boundary space: on an object with a transformation, each clip area now carries the inverse of the object's `CTM`, which readers such as WPS apply together with the object's own transformation.

  OFD 写出器不再在 `Clips` 上写 GB/T 33190-2016 未定义的 `TransFlag` 属性。裁剪区仍处于对象的外接矩形空间：对象带变换时，每个裁剪区域写上对象 `CTM` 的逆矩阵，WPS 等阅读器会把它与对象自身的变换一起应用。

- CMYK colours, including palette entries and 16-bit channels, now display as converted RGB instead of placeholders. Embedded ICC profiles are not applied.

  CMYK 颜色（包括调色板与 16 位通道）现在换算成 RGB 显示，不再显示为占位；内嵌的 ICC 配置文件暂不应用。

- The scene reads hexadecimal colour components (`#ee #20 #25`) as the standard allows, tolerates commas between components, and closes paths written with the SVG `Z`, instead of showing placeholders.

  场景按标准读取带 `#` 的十六进制颜色分量（如 `#ee #20 #25`），容忍逗号分隔的分量，并把 SVG 写法的路径闭合 `Z` 当作 `C`，不再显示占位。

- Comments on text ranges: the new `Comments` extension adds `addComment`, `replyToComment`, `setCommentResolved` and `removeComment`, each one undo step. The range follows later edits, and after every edit the editor rewrites only its own highlight annotations (`Subtype="QuireKit.Comment"`) so third-party OFD readers show the comment text; other producers' annotations stay byte for byte. The format layer adds the `set-owned-annotations` change and `source.readAnnotations()`.

  文字范围批注：新增 `Comments` 扩展，提供 `addComment`、`replyToComment`、`setCommentResolved`、`removeComment`，每个命令都是一步撤销。批注范围随编辑移动；每次编辑后，编辑器只重写自己的高亮注释（`Subtype="QuireKit.Comment"`），让第三方 OFD 阅读器能显示批注文字，其他生产者的注释逐字节保留。格式层新增 `set-owned-annotations` 变更和 `source.readAnnotations()`。

- Saving can shrink the fonts the editor embedded while editing to subsets of what the document draws (`compactOFDEditorFonts`): header and footer measurements are rebound and editing regions re-signed, so the font evidence checks pass after reopening, and fonts the opened file already had stay byte for byte. The format package adds the `replace-font-file` change and `fontFiles`/`fontUsage` readers. Single-drawing editing stands in a complete face when an embedded subset lacks a typed character.

  保存时可把编辑中嵌入的字体压缩为文档实际用到的子集（`compactOFDEditorFonts`）：重新绑定页眉页脚度量、重签区域绑定，重开后字体证据检查照常通过；打开时已有的字体逐字节不变。格式库新增 `replace-font-file` 变更与 `fontFiles`、`fontUsage` 读取。单对象编辑在嵌入子集缺少新输入的字时改用完整的代用字体。

- Clips made of stroked paths, paths with their own transform or text, and images with a border, an image mask or a substitute image now display correctly instead of as placeholders.

  由描边路径、自带变换的路径或文字构成的裁剪区，以及带边框、图像蒙版或替换图像的图像，现在能正确显示，不再显示为占位。

- Composite graphic units now follow `CT_VectorG` in GB/T 33190: the thumbnail is a `Thumbnail` element before `Content`, and `Content` holds the unit's drawings directly, without an ID or a layer. The OFD writer wrote the thumbnail as an attribute and wrapped the drawings in an identified layer, which strict readers can refuse. The unit's layers are written in order as one drawing sequence; units written in the earlier form still read.

  复合图元资源改为符合 GB/T 33190 中的 `CT_VectorG`：缩略图写成 `Content` 之前的 `Thumbnail` 元素，`Content` 直接包含图元，不带 ID，也不再包一层图层。此前 OFD 写出器把缩略图写成属性，并把图元包在带 ID 的图层里，严格的阅读器可能拒收。复合图元的各图层按顺序写成一个图元序列；按旧形式写出的复合图元仍可读取。

- Page content boxes set through the preservation layer are now recorded in the document's custom data instead of the page's ContentBox, so readers such as WPS, which draw only inside ContentBox, show the whole page: margins, backgrounds, headers, footers and page numbers. Reading a page area still returns the content box, from the record first and the page XML otherwise.

  通过保留层设置的页面版心改为记录在文档扩展数据中，不再写入页面的 ContentBox，WPS 等只绘制版心内内容的阅读器因此能显示整页：页边距、背景、页眉、页脚与页码。读取页面区域时仍然得到版心，先取记录，没有时取页面 XML。

- The preservation source gains a `copy-objects` change that copies text and path drawings onto a page of the same document under new IDs, keeping their XML and resources.

  保存层新增 `copy-objects` 改动：把文字与路径对象以新 ID 复制到同一文档的某页，保留原 XML 与资源。

- Custom document properties in `DocInfo/CustomDatas` can now be read with `documentInfo()` and set, changed or removed by name through `set-document-info`, rewriting only the affected entries; `documentDates()` reads the declared creation and modification dates.

  现在可以用 `documentInfo()` 读取 `DocInfo/CustomDatas` 中的自定义文档属性，并通过 `set-document-info` 按名称新增、修改或删除，只改写涉及的条目；`documentDates()` 读取文档声明的创建日期和修改日期。

- List OFD custom tag payload and schema references, and accept optional packaged XSD bytes when writing custom data.

  支持读取 OFD 自定义标引的数据和模式路径，并在写入业务数据时一并更新可选的包内 XSD。

- Custom tag lists written through the preservation entry, and their reference in `Document.xml`, now use the `ofd` namespace prefix that GB/T 33190 clause 7.1 requires instead of the default namespace. Tags added to a list that already uses the default namespace declare the prefix themselves, so the existing list is not rewritten; lists in the default namespace still read.

  通过保真修改入口写出的自定义标引列表及其在 `Document.xml` 中的引用，改用 GB/T 33190 第 7.1 条要求的 `ofd` 命名空间前缀，不再使用默认命名空间。往已使用默认命名空间的列表中追加标引时，新元素自行声明前缀，已有列表不被重写；默认命名空间的列表仍可读取。

- Pages no longer repeat the document's default paper. The writer takes the size most pages use as the document `PageArea` and writes a page `Area` only for pages that differ; setting a page's area or inserting a page adds no `Area` when the paper equals the plain inherited one, and changing a page back to that paper removes an `Area` that held only its paper. Areas that existing files declare stay untouched otherwise.

  页面不再重复写文档默认纸张。写出器以多数页面的尺寸作为文档 `PageArea`，只给不同的页写页级 `Area`；设置页面区域或插入页面时，纸张与继承的默认纸张相同就不写 `Area`，把页面改回默认纸张时，去掉只含纸张的页级 `Area`。其余情况下，已有文件里的页级 `Area` 保持原样。

- Jump, bookmark and outline destinations written by the OFD writer now carry `Left`, `Top`, `Right`, `Bottom` and `Zoom` as attributes, as `CT_Dest` in GB/T 33190 defines them. They were written as child elements, so readers dropped the target position. Destinations written in the earlier form are still read.

  OFD 写出器写出的跳转、书签与大纲目标，其 `Left`、`Top`、`Right`、`Bottom`、`Zoom` 改为按 GB/T 33190 中 `CT_Dest` 的定义写成属性。此前写成子元素，阅读器会丢失目标位置。读取仍兼容旧写法。

- Export `digestOFDBytes`, the SHA-256 digest the package already uses for byte-backed resources, so hosts can recognise identical images or fonts before adding them to a document.

  导出 `digestOFDBytes`。它是本包对字节资源已在使用的 SHA-256 摘要，宿主可以在把图片或字体加入文档前先识别出相同的资源。

- `DocUsage` now takes the values of GB/T 33190-2016 table 4: `Normal`, `EBook`, `ENewsPaper` and `EMagzine`. The earlier `Book`, `NewsPaper` and `Magzine` are deprecated; they are still accepted and are written as the standard values.

  `DocUsage` 改用 GB/T 33190-2016 表 4 规定的取值：`Normal`、`EBook`、`ENewsPaper`、`EMagzine`。原先的 `Book`、`NewsPaper`、`Magzine` 标为弃用，仍可传入，写出时转换为标准取值。

- The OFD writer now places `Creator` and `CreatorVersion` after `Keywords` in `DocInfo`, as `CT_DocInfo` in GB/T 33190 orders them; they came before `CreationDate`, which strict readers can refuse.

  OFD 写出器把 `DocInfo` 中的 `Creator`、`CreatorVersion` 改为写在 `Keywords` 之后，符合 GB/T 33190 中 `CT_DocInfo` 的顺序；此前它们写在 `CreationDate` 之前，严格的阅读器可能拒收。

- Add document-level body and heading font defaults with independent script slots, explicit inheritance, atomic native font embedding and reflow, and undo/save/reopen support. Preserve direct fonts and legacy regions, reuse paragraph measurements by effective font dependencies, and keep the current input position when applying settings. Expose document-wide font visibility for safe shared resource references.

  新增文档级正文与标题默认字体，支持独立脚本槽、显式继承、原子字体嵌入与重排，以及撤销、保存重开。保留局部字体和旧区域的原始外观，按有效字体依赖复用段落度量，应用设置时保持原输入位置。提供文档共享字体可见性查询，确保默认值引用正确范围的资源。

- Read and change OFD document information: `source.documentInfo()` returns the title, author, subject, abstract and keywords, and the `set-document-info` change edits only the given fields in place, keeping the producer and every other byte of `OFD.xml`; signed and archival documents stay read-only.

  读取与修改 OFD 文档信息：`source.documentInfo()` 返回标题、作者、主题、摘要与关键词；`set-document-info` 变更只原地修改给出的字段，保留生成软件标识和 `OFD.xml` 的其余字节；签名文档与归档文档仍为只读。

- `OFDSourceDocument.overview()` reads a Document's pages with their paper and layers, every font it declares, embedded or named only, and its `DocID`, for document information panels.

  `OFDSourceDocument.overview()` 读取文档的页面纸张与图层、声明的全部字体（已嵌入或仅有名称）及 `DocID`，供文档信息面板使用。

- Standard annotations can be added, changed and removed with the `edit-annotations` change, including annotations other producers wrote; annotations not named keep their bytes. Read annotations now report `readOnly`, `noZoom` and `noRotate`; changing an annotation marked read-only (the standard default) needs `override`.

  新增 `edit-annotations` 变更，可以新建、修改、删除标准批注，包括其他软件写的批注；未涉及的批注逐字节保留。读取的批注新增 `readOnly`、`noZoom`、`noRotate`；修改标为只读的批注（标准默认只读）需要声明 `override`。

- OFD files that declare version 1.1 or 1.2, such as files WPS writes after rotating a page, can now be edited. They use the same structure as 1.0, and saving keeps the declared version. Undeclared later versions stay read-only.

  声明版本为 1.1 或 1.2 的 OFD 文件（例如 WPS 旋转页面后写出的文件）现在可以编辑。它们与 1.0 结构相同，保存时保留原版本号；更高的未知版本仍然只读。

- Every-page seals keep their distances to the page edges nearest them, recorded as the group's `anchor`, so a seal near the lower-right corner stays there on landscape and other-sized pages at its own size and upright, instead of using the same coordinates on every page and falling off smaller or landscape pages.

  每页同位置章改为保持到最近两条页边的距离（记录在章位组的 `anchor` 中）：右下角的章在横向页和其他尺寸的页上仍在右下角，保持实际尺寸、不旋转；不再每页用同一坐标，导致落到横向页或小页面之外。

- Add explicit archive release APIs that prepare an editable ordinary OFD revision while preserving the original source, object identities and embedded semantics. Keep independent signature, permission and version restrictions, and leave confirmation and save targets to the host so browser, online and disk editors can share the same workflow.

  新增显式解除归档接口，在保留原始源、对象身份及内嵌语义的同时准备可编辑的普通 OFD 版本。签名、权限与版本等独立限制仍生效，确认交互和保存位置由宿主决定，浏览器、在线与磁盘编辑器可复用同一流程。

- Open external fixed-layout content with anonymous drawings without inventing editable IDs. Add a diagnosed, narrowly bounded RGB preview fallback for unresolved colour-space references and support short external glyph displacement queues. Preserve original bytes and signature restrictions while rendering invoice templates, text and images.

  支持打开含无 ID 图元的外来固定版式内容，不制造可编辑对象身份。为失效颜色空间引用提供有明确诊断的有限 RGB 预览回退，并支持外来文字的短位移队列。在显示票据底版、文字和图片的同时，保留原文件字节与签名编辑限制。

- Validation now rejects a `FitR` destination that lacks any of `left`, `top`, `right` or `bottom`: GB/T 33190-2016 table 54 defines `FitR` as the rectangle those four coordinates give, so readers cannot resolve one with a coordinate missing.

  校验现在拒绝缺少 `left`、`top`、`right`、`bottom` 任一项的 `FitR` 目标：GB/T 33190-2016 表 54 规定 `FitR` 是由这四个坐标确定的矩形区域，缺少任何一项阅读器都无法定位。

- More foreign OFD files open and display: the legacy namespace without the 2016 suffix is read as the standard one, drawings with a missing or negative Boundary are shown without becoming edit targets, and documents with duplicate or zero IDs open read-only. Text whose embedded font is a bare CFF font is drawn from its glyph outlines, and text whose font file is missing or unreadable is shown in a host font instead of placeholders.

  更多外来 OFD 文件能打开并显示：不带 2016 后缀的早期命名空间按标准命名空间读取；缺少 `Boundary` 或宽高为负的图元能显示，但不作为编辑目标；ID 重复或为 0 的文档只读打开。嵌入字体是裸 CFF 的文字按字形轮廓绘制；字体文件缺失或无法读取的文字改用本机字体显示，不再显示为占位。

- Every foreign OFD file of the public sample set now opens and displays: packages with data before the ZIP, references whose letter case differs from the archive member, and declared resource files that are missing no longer stop the document. Files in the early namespace without the 2016 suffix report it and are written back in the standard namespace when an edit is saved.

  公开样例中的外来 OFD 文件现在全部能打开并显示：ZIP 前带有其他数据的包、引用路径与包内条目大小写不一致、声明的资源文件缺失，都不再导致整份无法显示。使用不带 2016 后缀的早期命名空间的文件会给出诊断，保存改动时按标准命名空间写回。

- Pages of documents from other programs that offer nothing to edit can be taken over on the first click in text mode: drawings without IDs get IDs above `MaxUnitID` (`identify-objects`, `identifyDocumentObjects`), and a blank page gets an empty body paragraph in the editor's font (`insert-blank-text`, `adoptBlankPage`), each as one undo step; watermark and page-number annotations stay as they are. Hosts opt in with the view's `onForeignPage`.

  其他软件生成、无处可编辑的页面可在文字模式下首次点击时接管：没有 ID 的图元分配大于 `MaxUnitID` 的新 ID（`identify-objects`、`identifyDocumentObjects`）；空白页用编辑器字体新建一个空正文段落（`insert-blank-text`、`adoptBlankPage`），各为一个撤销步；水印、页码等批注保持不变。宿主通过视图的 `onForeignPage` 启用。

- Body text recognized in another program's OFD now takes its line pitch from the file's own line boxes when they are there, adopts form rows (text lined up with blanks, framed or shaded areas) as editable lines, leaves only text in real columns or ruled tables as drawn, and can edit text that was clipped to table cells.

  识别其他软件生成的 OFD 正文时，文件自带行框就直接取行距；表单行（带空白的对齐文字、带框或底色的区域）按行接管为可编辑文字，只有真正分栏或四周画线的表格文字保持原样；裁剪在表格单元格里的文字也可以编辑。

- XML parts declared in GB 18030 (also GBK and GB2312) now open. Untouched parts keep their bytes; an edited part is written in UTF-8 with its declaration changed to match.

  声明为 GB 18030（含 GBK、GB2312）编码的 XML 部件现在可以打开。未改动的部件保留原字节；改写的部件以 UTF-8 写出，并相应修改编码声明。

- Let text replacements remove owned auxiliary text objects through `decorationKeys`, alongside decoration paths, so generated list markers are deleted together with their region.

  文字对象替换的 `decorationKeys` 除装饰路径外也可移除归属的辅助文字对象，使生成的列表编号随所属区域一起删除。

- The scene shows GIF images, which some producers use for page backgrounds, by converting their first frame to PNG.

  场景可显示 GIF 图片（部分生产者用作页面底图）：取第一帧转为 PNG 显示。

- Text saved through the preservation entry no longer writes a glyph mapping when every glyph is the embedded font's default cmap glyph, so readers draw it through the path every implementation supports. When a mapping is needed, each line gets its own mapping placed before it and counted within it, as GB/T 33190 defines; a single mapping covering several lines and trailing them made readers draw wrong glyphs or drop whole paragraphs. Reading still accepts the earlier trailing form and mappings counted across the whole object.

  通过保真修改入口保存的文字，当每个字形都等于内嵌字体 cmap 的默认字形时不再写字形映射，阅读器走所有实现都支持的路径绘制。确实需要映射时，每一行在自己前面写一个按本行计数的映射，符合 GB/T 33190 的定义；原先一个映射覆盖多行并排在最后，导致阅读器画错字形或整段不显示。读取仍兼容旧的尾随写法和按整个对象计数的映射。

- Consecutive grid insertions, grid updates, and border and fill replacements in one transaction are now written together, so each page they touch is read once instead of after every operation. Writing many tables is several times faster; the written bytes are the same as applying the operations one by one.

  同一事务中连续的插入网格、更新网格、替换边框与底色现在合并写入，涉及的每一页只读取一次，不再每条操作后都重读。写入大量表格时快数倍，写出的字节与逐条执行完全相同。

- Support source-backed OFD graphics, recover evidenced paragraph, table, list, column and contents structures in foreign documents, and retain editable writing directions during OFD editing and Word export. Accept equivalent text positioning after compatible producer rewrites and prefer available embeddable faces of the original family for missing glyphs.

  支持保留编辑源的 OFD 绘图，恢复外来文件中有证据的段落、表格、列表、分栏和目录，在 OFD 原位编辑与转 Word 时保留可编辑的文字方向。兼容第三方程序等价改写的文字定位，缺字时优先尝试可嵌入的同族字体。

- Add shared rich-text headers and footers with atomic page projections, edge distances, removal, undo, and native OFD round trips. Reuse paragraph input and formatting, isolate body selections, restore the body caret after story editing, and retain overflowing content as an editable draft. Text-flow records now reference canonical story content instead of duplicating it on every page.

  新增共享富文本页眉页脚，支持原子更新逐页绘制、边缘距离、删除、撤销和原生 OFD 保存重开。复用段落输入与格式机制，隔离正文选区，退出页眉页脚时恢复正文光标，超出预留空间时保留可修改草稿。文本流记录引用唯一的共享内容，不再逐页重复保存逻辑段落。

- Add `readImageResourceId` to `OFDSourceDocument`, reading which resource an image drawing references without loading its bytes.

  `OFDSourceDocument` 新增 `readImageResourceId`，不读取图片数据即可得知图片对象引用的资源。

- Reuse unchanged XML and page object indexes across immutable source revisions while rechecking the current edit policy and document/page IDs. Add exact effective entry comparison and a bounded, view-owned scene reader that retains certified pages. Preserve unchanged SVG pages, image URLs and font bytes during editing and history, expose actual page paint counts, and scope input styling to the active page.

  在不可变源快照之间复用未变化的 XML 与页面对象索引，同时重新校验当前编辑权限与文档/页面 ID。新增实际条目差异查询与有界、视图独占的场景读取器，按完整依赖证明保留页面。编辑及历史操作复用未变化页的 SVG、图片 URL 和字体字节，提供实际页面绘制计数，并将输入样式限定到活动页。

- Add character-range formatting and typing styles with Classic-style toolbar integration. Preserve inline styles through editing, atomic cross-node formatting, undo and OFD save/reopen. Project emphasis, colors and decorations to standard native drawings, retain source paint and unchanged paragraph measurements, and expose mixed formatting state to framework-independent views.

  新增字符范围格式与待输入样式，并接入 Classic 风格工具栏。输入、跨节点原子格式化、撤销及 OFD 保存重开保留行内样式。粗斜体、颜色与装饰投影为标准原生图元，保留源绘制属性和未变化段落的字体度量，为框架无关视图提供混合格式状态。

- Add on-page text insertion, grapheme-safe UTF-16 selection, native clipboard and composition previews, with source-coordinate caret tracking and bounded active-line rendering. Support empty TextCode preservation and editing after reopening, including self-closing and lexically retained XML content.

  新增页面文字原位输入、字素安全的 UTF-16 选区、原生剪贴板及组合输入预览，光标遵循源坐标并限制重绘到活动文字。支持清空 TextCode 后保真保存并重新编辑，覆盖自闭合标签与原有 XML 词法内容。

- Complete OFD picture transforms, hyperlinks, paragraph anchoring, atomic wrapping conversions and portable inline-picture clipboard resources. Preserve nonrectangular picture wrapping in editable Classic OFD exports, restore deferred writing for wrapped sections, and batch compatible glyph outlines to reduce cross-page typing work.

  补齐 OFD 图片变换、超链接、段落锚定、环绕模式原子互转和携带行内图片资源的剪贴板。在 Classic 可编辑 OFD 导出中保留非矩形图片轮廓，恢复环绕分节的远页延后写，并合并兼容字形轮廓以减少跨页输入的绘制工作。

- The scene shows JBIG2 images in the generic-region coding producers use for invoice QR codes and seals, converted to PNG; other JBIG2 codings still show a placeholder.

  场景可显示 JBIG2 图片：发票二维码、印章等生产者常用的通用区域编码解码后转为 PNG 显示；其他 JBIG2 编码仍显示占位。

- Graphics without their own drawing parameter now use the one their layer names, so layer-wide colours and line widths display.

  没有自己绘制参数的图元现在使用所在图层的绘制参数，图层统一设置的颜色和线宽能正确显示。

- Documents whose only ID problems are layer IDs, such as one layer ID reused on every page or a layer ID of 0, open editable; layers are found by their place in the page, and their IDs are kept as written. Duplicate or invalid IDs on other elements still open the document read-only.

  只有图层 ID 有问题的文档（如每页图层共用一个 ID、图层 ID 为 0）现在可以编辑：图层按页内位置定位，ID 原样保留。其他元素的 ID 重复或无效时仍只读打开。

- Bookmark updates in the preservation entry can now list link drawings, whose click jumps are written as explicit page destinations that move with their bookmark. Some readers refuse a whole file when a jump only names a bookmark, so the editor no longer writes that form; the bookmark name stays in the editor's own records.

  保真修改入口的书签更新可以附带链接对象，这些对象的点击跳转改写为明确的页面目标位置，并随书签移动。有的阅读器遇到只写书签名的跳转会拒绝打开整个文件，所以编辑器不再写这种形式；书签名保留在编辑器自己的记录里。

- Links can target the top of the document and body headings, as in Classic's link dialog. `#_top` compiles to a standard XYZ jump to the first page (new `goto-page` text action). A heading link reuses the heading's hidden table-of-contents anchor or adds one in the same undo step (`setTextLink({ heading })`, `view.links.headings`). `EditorLinkForm` shows the "Document top/heading" choice when given `headings`.

  链接可以指向文档顶端和正文标题，与 Classic 的链接对话框一致。`#_top` 编译为跳到首页的标准 XYZ 目标（新增文字动作 `goto-page`）。标题链接复用标题的隐藏目录锚点，没有锚点时在同一步撤销中添加（`setTextLink({ heading })`、`view.links.headings`）。`EditorLinkForm` 传入 `headings` 时显示“文档顶端/标题”选项。

- Editing a long OFD document touches only the content near the edit: unchanged regions, records, footnotes and object IDs are reused instead of being read again from every page, and the view no longer re-checks every text region when it repaints.

  编辑长 OFD 文档时只处理改动附近的内容：未变的区域、记录、脚注和对象编号直接复用，不再逐页重新读取；视图重绘时也不再重新校验全部文字区域。

- The scene shows images whose file sits in another resource folder of the document than the reference names, draws nothing for images without a resource reference, and draws graphics whose drawing parameter is missing with their own attributes, instead of placeholders.

  场景容忍外来文件资源写得不规范：图片文件放错资源目录时按文档内唯一同名文件显示；没有资源引用的图片不绘制；引用了不存在的绘制参数的图元按自身属性显示，不再显示占位。

- Bind measured OFD glyphs to the exact embedded font bytes, validate glyph ranges before committing, and embed matching fallback resources when a saved subset cannot represent new text. Preserve font evidence through header/footer pagination and keep older story records readable. Reject overflowing text-box commits while retaining the editable draft. Expose cached font identity and character-mapping inspection for package consumers.

  将 OFD 字形度量绑定到实际嵌入的字体字节，在提交前验证字形范围，并在已存子集无法表示新文字时补嵌匹配的回退字体。页眉页脚分页保留字体证据，兼容读取旧版共享内容记录；文本框超限时拒绝提交并保留可编辑草稿。格式包提供带缓存的字体身份及字符映射检查接口。

- Add rectangular OFD table-cell merging and restoration to existing grid tracks, preserving rich paragraphs, stable identities and atomic undo. Share native grid path generation and spanning-row height calculation, and make hit testing, selection, Tab navigation, row/column edits and draft chrome follow logical cell spans. Persist validated span geometry while retaining older table metadata support.

  增加 OFD 表格矩形合并与取消合并，恢复已有网格轨道并保留富文本段落、稳定身份和原子撤销。共用原生网格路径和跨行高度运算，使命中、选区、Tab 导航、行列操作与草稿操作条遵循逻辑单元格跨度。保存并校验跨度几何，继续兼容旧表格元数据。

- Moving or copying drawings to another page no longer writes a page resource location that leaves the page's directory (`../Page_N/…`), which package verification rejects as unsafe. The page-local resource file the drawings use, such as an inserted image's, is declared once as a document resource instead, so every page can draw it while each resource keeps its single declaration.

  把图元移动或复制到另一页时，不再写出跳出本页目录的页面资源位置（`../Page_N/…`），包校验会把这种位置判为不安全。图元所用的页面资源文件（例如插入图片的资源文件）改为在文档资源中声明一次，所有页面都能使用，每个资源仍只声明一次。

- Read commonly used uncompressed BMP images embedded in OFD documents. Preview their pixels through the existing PNG path and preserve the original resources when saving.

  读取 OFD 内嵌的常见未压缩 BMP 图像。预览复用 PNG 像素路径，编辑保存时保留原始图像资源。

- Read and write native OFD action regions, expose click targets in the scene, and enforce annotation permissions for every annotation edit. Emit the standard printing default when only a copy count is given and accept all six standard page layout preferences.

  读写 OFD 原生动作区域，在场景中提供点击目标，并为批注的增删改执行文档权限。仅指定打印份数时写出标准默认值，并支持页面布局首选项的六种标准取值。

- Expose immutable native OFD outlines through the preservation API, including hierarchy, expansion state and document-local page or bookmark destinations. Keep unavailable targets visible with a reason and preserve unchanged archive bytes when reading navigation.

  保真 API 支持读取标准 OFD 大纲，返回不可变的层级、展开态和同文档页面或书签目标。无法跳转的条目保留标题及原因，读取导航不改变原始文件字节。

- Add the `replace-paths` source change for inserting, replacing and removing filled and stroked paths with any standard path commands in one atomic transaction, and `readPath` for reading back paths whose paint is fully explicit.

  新增 `replace-paths` 源变更，可在一次原子事务中插入、替换或移除带填充与描边、使用任意标准路径命令的路径；新增 `readPath`，读回绘制属性完全显式的路径。

- Add native OFD table borders with exact shared-edge ownership, eight range actions, four line styles, point widths and opaque RGB colors. Preserve borders through text growth, row and column edits, merging, undo and save/reopen, with safe text insets and reversible previews even when the structural grid is invisible. Share Classic's border panel and width input batching through editor-ui, and reuse layout stroke and dash helpers without introducing a second rendering model.

  新增原生 OFD 表格边框，提供精确共边、八种范围操作、四种线型、磅值线宽与不透明 RGB 颜色。文字撑高、行列操作、合并、撤销和保存重开均保留边框，内容内缩容纳粗线，网格不可见时仍支持可取消的输入预览。通过 editor-ui 共用 Classic 边框面板与线宽输入合并，并复用 layout 的笔画和虚线规则，不引入第二套绘制模型。

- Add native OFD paragraph regions with body and heading roles, bounded automatic wrapping, paragraph splits and merges, soft breaks, visual-line selection and embedded-font page editing. Persist source bindings through standard CustomTags and compile confirmed paragraphs into native text objects through atomic, permission-checked transactions with undo-to-original preservation.

  新增 OFD 原生段落区域，支持正文与标题角色、有界自动折行、段落拆合、软换行、视觉行选区和嵌入字体页面编辑。通过标准 CustomTags 保存源对象映射，确认后以原子、权限校验的事务生成原生文字对象，并支持撤销恢复原始文件。

- Fix font-height carets, support editing complete one-to-one OFD glyph mappings, and connect compatible imported text fragments for character selection. Add persistent paragraph size and alignment, framework-independent format notifications, and automatic missing-glyph fallback with atomic native font embedding, resource reuse and source-preserving undo.

  修复字体光标高度，支持完整一对一 OFD 字形映射编辑，并关联兼容的外来文字碎片进行字符拖选。新增可持久化的段落字号与对齐、框架无关的格式通知，以及缺字自动回退、原生字体原子嵌入、资源复用和保真撤销。

- Text whose TextCode has neither `DeltaX` nor `DeltaY` advances by glyph widths, as other readers draw it, in display, caret measurement and body adoption alike; vertical text that writes only `DeltaY` keeps the standard's no-offset reading. `ofdTextCodeAdvancesNaturally` exposes the rule.

  `TextCode` 既无 `DeltaX` 也无 `DeltaY` 的文字按字形宽度前进，与其他阅读器一致，显示、光标测宽与正文接管同一规则；只写 `DeltaY` 的竖排仍按标准不在 X 方向偏移。规则经 `ofdTextCodeAdvancesNaturally` 提供。

- The scene reads a TextCode repetition of zero (`g 0 v`) as nothing and draws negative line widths and out-of-range alpha with the nearest valid value, instead of placeholders.

  场景把 TextCode 中重复次数为 0 的写法（`g 0 v`）读作空，负线宽与超出范围的透明度按最接近的有效值显示，不再显示占位。

- Pressing Enter or typing past the bottom of a page in a long OFD document keeps input on the next page instead of losing it, and the pages written later no longer stall input with a long batch: an unsafe stopping page moves the stop a few pages on rather than writing the whole section. Commits at a page bottom also skip repainting a draft that is about to move on, and page areas are read once per revision.

  在长 OFD 文档的页底回车或继续输入，跨到下一页后输入不再丢失；后台补写远处页面时不再因为一次写完整节而卡住输入，遇到不能停的页会把停点往后挪几页。页底跨页时不再重画马上要移走的草稿，页面区域每个版本只读一次。

- Pages now list template references and page resources before the page area, in the order `Page.xsd` of GB/T 33190 requires. The OFD writer put `PageRes` after `Area`, and the preservation entry added template references and page resources after it; strict readers can refuse such pages. Existing children of an opened page are never reordered, and pages written in the earlier order still read.

  页面中的模板引用与页面资源改为写在页面区域之前，符合 GB/T 33190 中 `Page.xsd` 规定的顺序。此前 OFD 写出器把 `PageRes` 写在 `Area` 之后，保真修改入口新增的模板引用和页面资源也加在它之后；严格的阅读器可能拒收这样的页面。已打开页面原有的子元素不会被重排，按旧顺序写出的页面仍可读取。

- Pages can now be written with a content box: `addPage` accepts `contentBox`, and an export plan page accepts `contentRect`, written as the page's `Area/ContentBox`.

  写出页面时可以带版心：`addPage` 接受 `contentBox`，导出计划的页面接受 `contentRect`，写成页面的 `Area/ContentBox`。

- Add the `PageDecoration` extension (`@quirekit/ofd-editor-core/page-decoration`) with self-describing `setPageBackground` and `setPageWatermark` commands: the background colour and text watermark become template pages below and above every page in one undo step, are registered as floating so body layout never moves around them, and keep their parameters for editing. `syncOFDPageDecorations()` returns the references pages are missing after page changes; `set-page-template` without `paths` adds only those references.

  新增 `PageDecoration` 扩展（`@quirekit/ofd-editor-core/page-decoration`），提供自描述的 `setPageBackground` 与 `setPageWatermark` 命令：页面背景色与文字水印以模板页形式绘制在每页内容之下与之上，一步撤销，登记为浮动对象，正文排版不会为其让位，并保存参数以便再编辑。`syncOFDPageDecorations()` 返回增删页后页面缺少的模板引用；不带 `paths` 的 `set-page-template` 只补这些引用。

- Use font-height character highlights and configurable paragraph line spacing and paragraph gaps. Add atomic native paper and margin settings with explicitly bound body reflow and independently configurable page corners. Restore first-pointer editing on glyph ink, order imported text with baseline tolerance, and support source-preserving rectangular text clips with native font fallback.

  字符高亮使用字体高度，支持配置段落行距与段前段后间距。新增原生纸张与页边距的原子设置、显式绑定正文的联动折行和独立配置的四角标记。修复点击实际字形时的首次指针交接，按基线容差排序外来文字，并支持保留矩形裁剪的文字重排与原生字体回退。

- Add atomic source operations that insert an empty page after an existing one (inheriting its templates and page-area override), remove pages without drawing content or navigation references, and move native drawings to another page while retaining their IDs, page resources and drawing order. Unchanged entries keep their original bytes.

  新增原子的源文档操作：在指定页之后插入空白页（沿用来源页的模板与页面区域声明），删除不含绘制内容且未被导航引用的页面，以及把原生绘制对象移到另一页并保留对象 ID、页面资源与绘制顺序。未涉及的条目保留原始字节。

- Add `getPageTemplateFingerprint(documentPath, templateId)` to the source document: SHA-256 change evidence for a whole template page, its drawings and the resources they reference, normalized the same way as object fingerprints. Editors can tell when other software changed a template they drew.

  源文档新增 `getPageTemplateFingerprint(documentPath, templateId)`：对整个模板页（其中的图形和引用的资源）取 SHA-256 变化凭据，规范化方式与对象指纹相同。编辑器可以据此发现自己画的模板被其他软件改过。

- `OFDSourceDocument.pageTemplateObjects(documentPath)` lists the drawing objects inside a document's template pages, nested ones included, with the template holding each. `objects` lists page drawings only, so this is how to find a template drawing by ID, such as a background or watermark.

  新增 `OFDSourceDocument.pageTemplateObjects(documentPath)`，列出文档各模板页中的图元（包括嵌套在页面块里的），并给出每个图元所在的模板。`objects` 只列页面上的图元，按 ID 查找背景、水印等模板里的图元时用它。

- Add the `set-page-template` change and `source.pageTemplates()`: a named template page of filled paths, with optional transparency and rotation, is created, replaced or removed and referenced by every page, below or above the page content; inserted pages inherit it and other templates stay untouched.

  新增 `set-page-template` 变更与 `source.pageTemplates()`：按名称创建、替换或移除由填充路径组成的模板页（可带透明度与旋转），全部页面引用它并绘制在页面内容之下或之上；新插入的页面自动继承，其他模板保持不变。

- Path objects now write `StrokeColor` before `FillColor`, as `CT_Path` in GB/T 33190 requires; text objects and drawing parameters keep `FillColor` first, as their own types require. The OFD writer and the preservation entry wrote paths with both colours in the wrong order. Paths written in the earlier order still read.

  路径对象改为先写 `StrokeColor` 再写 `FillColor`，符合 GB/T 33190 中 `CT_Path` 的要求；文字对象与绘制参数按各自类型的定义仍是 `FillColor` 在前。此前 OFD 写出器和保真修改入口写同时有两种颜色的路径时顺序相反。按旧顺序写出的路径仍可读取。

- `replace-paths` accepts a `pagePath` instead of an anchor, painting paths at the end of the page's top layer and creating a layer when the page has none, so shapes can be drawn on pages without any object.

  `replace-paths` 可用 `pagePath` 代替锚点，把路径画在页面最后一个内容层末尾，页面没有内容层时新建一层，因此可以在没有任何对象的页面上画形状。

- OFD pages now show `Pattern` fills, such as the tiled image watermarks other producers write, by tiling the cell content with its step and transform. Gradients that cannot be previewed yet are skipped with a notice instead of being painted as an opaque block over the page.

  OFD 页面现在能显示 `Pattern` 底纹（例如其他软件写出的图片多行水印），按步长与变换平铺单元内容。暂时无法预览的渐变改为跳过并提示，不再画成盖住页面的不透明色块。

- Document permissions report every item of the standard (export, signature, watermark, print with its copy limit, screenshots and the validity period). Annotations cannot be added where `Annot` is false, and watermarks cannot be added where `Watermark` is false.

  文档权限读出标准中的全部各项（导出、签名、水印、打印及份数限制、截屏与有效期）。`Annot` 为 false 时不能新增批注，`Watermark` 为 false 时不能添加水印。

- Text changed through the preservation entry now keeps spaces as spaces instead of writing them as `\0020`. Readers, including the standard's reference reader, show that escape literally, which garbled every edited line containing a space. Edge spaces and line controls are written as XML character references, and a backslash is read as an escape only when four hexadecimal digits follow it.

  通过保真修改入口改写的文字不再把空格写成 `\0020`。各家阅读器（包括标准起草方的阅读器）都会把这个转义原样显示出来，导致凡是含空格的行都显示错乱。首尾空格与换行类字符改用 XML 字符引用；只有后面紧跟四位十六进制数字的反斜杠才按转义读取。

- Add source-preserving geometry and positioned-text edits. Expose effective matrices and per-feature restrictions, support positive object scaling and quarter-turn rotation, and add the optional text-editing extension for replacing existing TextCodes with explicit placement. Keep mixed-field transactions atomic and preserve untouched source data and undo-to-original bytes.

  新增保真几何与定位文本编辑。公开有效矩阵和分能力限制，支持对象正比例因子缩放与直角旋转，并新增可选文字编辑扩展，以显式定位替换现有 TextCode。混合字段修改保持原子性，保留未修改的源内容，并可撤销恢复原始字节。

- Add a source-preserving OFD reader with minimal boundary edits and exact no-op saves, plus a headless editor kernel with feature extensions, typed commands, atomic transactions, object selection, and undo/redo. Signed containers remain read-only; cryptographic verification and browser UI are not included.

  新增保真 OFD 读取、最小边界改写与无修改原样保存，并提供具备功能扩展、类型化命令、原子事务、对象选区及撤销重做的无 UI 编辑内核。带签名容器保持只读；本次不包含密码学验签和浏览器 UI。

- OFD PDF downloads embed the used glyphs from the preview's matching local fonts when access is allowed. The converter supports Apple TrueType faces, preserves the source's own embedded programs, and retains font declarations when the matching preview face is unavailable.

  OFD 导出 PDF 时，可在获得本机字体权限后嵌入预览实际使用的字形。转换器支持 Apple TrueType 字体，沿用源文件自带的字体程序，无法取得可嵌入的预览字面时保留原字体声明。

- Keep recorded groups of drawings together when reading a protected OFD. The reader checks the original object IDs and page membership, and content edits continue to require permission.

  读取受保护的 OFD 时，按原生对象 ID 和所属页面识别已记录的绘制组合，整块显示内容边框。修改这些对象仍需要编辑权限。

- The preservation layer can now remove custom data: a `remove-custom-data` change drops the payloads whose namespace starts with a given prefix, together with their custom tags, and leaves other producers' custom data byte for byte.

  保真层新增删除自定义数据：`remove-custom-data` 变更按命名空间前缀删除对应数据及其自定义标引，其他程序写入的自定义数据逐字节保留。

- Removing a bookmark through the preservation entry now rewrites every jump that named it — document open actions, outline entries and page links of that document — as the destination the bookmark had, instead of leaving them pointing at a missing name.

  通过保真修改入口删除书签时，该文档中所有按名称跳到它的动作（文档打开动作、大纲项和页面链接）改写为书签原来的目标位置，不再留下指向不存在名称的跳转。

- A new `restack-objects` source change paints editable drawings that share one parent beneath or above the parent's other drawings, keeping their own order, IDs and resources, so an editor can put a picture behind or in front of the text on its page.

  新增源变更 `restack-objects`：把同一父节点下的可编辑绘制对象移到其他对象之下或之上绘制，保持它们之间的顺序、ID 与资源不变，编辑器可借此把图片放到本页文字下方或上方。

- Restrict editing through standard OFD permissions: the `restrict-editing` change and the `restrictEditing` command (`DocumentPermissions`) declare `Edit=false`, optionally keeping annotations allowed, and the editor becomes read-only; `source.releaseEditRestriction()` and `editor.prepareEditRelease()` prepare a working revision with editing allowed again, like releasing an archive.

  通过标准 OFD 权限限制编辑：`restrict-editing` 变更与 `restrictEditing` 命令（`DocumentPermissions`）声明 `Edit=false`，可选保留批注权限，编辑器随之只读；`source.releaseEditRestriction()` 与 `editor.prepareEditRelease()` 生成恢复可编辑的工作版本，与解除归档状态的做法一致。

- Preserve native body glyph positions when focusing or editing an OFD. In-row edits patch the affected drawing and caret positions, and ordinary text that needs new lines reflows only its paragraph. Expose original bookmark destinations so anchors can follow the drawings that move.

  OFD 正文获得焦点和行内编辑时保留原有字位。能容纳的编辑只更新受影响的绘制和光标位置，普通正文确需断行时只重排变化的段落。提供原生书签坐标，让书签跟随实际移动的内容。

- Saving an opened OFD package now copies the compressed bytes of members that did not change, such as embedded fonts and images, instead of compressing them again, so saving a large document after a small edit is much faster.

  保存打开过的 OFD 包时，未改动的成员（如嵌入字体和图片）直接沿用原来的压缩数据，不再重新压缩，大文档小改后保存明显更快。

- Expose template ownership on OFD scene graphics so converters can preserve recurring backgrounds and watermarks without duplicating their native appearances.

  为 OFD 场景图形补充模板来源信息，使转换器能保留重复背景和水印，并避免重复输出其原生外观。

- Save pending seal placements with unsigned documents: the `Signing` extension stores them in a private record through the undoable `setSealPlacements` command, signing removes the signed group from it, and signed or read-only documents keep placements in the session so their signatures stay valid. `readOFDSealPlacementGroups` checks a list of placement groups, and test certificates now declare digital-signature and non-repudiation key usage.

  待签章位随未签文档保存：`Signing` 扩展通过可撤销的 `setSealPlacements` 命令把章位写入私有记录，签署时从记录中移除已签的组；已签或只读的文档只在会话中保存章位，以免使已有签名失效。新增 `readOFDSealPlacementGroups` 校验章位组列表；测试证书现在声明“数字签名、不可否认”的密钥用途。

- Read the optional timestamp that a version 5 electronic seal (GM/T 0031-2025) carries over its maker's signature, and report its check as `seal.timestamp` and `seal.timestampCheck` in the verification result without changing the signature status. `createOFDTestSeal` can now write version 5 seals with such a timestamp.

  读取第 5 版电子印章（GM/T 0031-2025）对制章签名附带的可选时间戳，在验证结果的 `seal.timestamp` 和 `seal.timestampCheck` 中报告核对结果，不改变签名状态。`createOFDTestSeal` 现在可以生成带这种时间戳的第 5 版测试印章。

- OFD preview and PDF export share text positioning. PDF export preserves searchable invoice text with embedded, local or substitute fonts, draws explicit glyph mappings with their original Unicode, and retains physical stroke widths and joins. The editor groups repeated export differences by page and cause.

  OFD 预览与 PDF 导出共用文字定位。导出可通过内嵌、本机或替代字体保留发票原文和搜索能力，按指定字形重绘并保留其 Unicode 映射，正确输出物理线宽和连接样式。编辑器按页和具体原因合并重复的导出差异提示。

- Add configurable OFD semantic nodes with versioned codecs, source evidence, atomic model/projection commands and cached recovery. Add isolated image replacement and a headless flowchart adapter that reuses existing graph models and shared edit requests, preserving standard OFD appearance and undoable editing after reopening.

  新增可配置 OFD 语义节点，提供版本编解码、源证据、模型与绘制原子命令及缓存恢复。增加隔离图片替换与无 UI 依赖的流程图适配器，复用既有图形模型和共享编辑请求，保留标准 OFD 外观，重开后仍可编辑并撤销。

- The preservation layer can replace a Document's standard outline (`Document/Outlines`) with a `set-outlines` change: entries with titles, click jumps to XYZ destinations and nested children, written in the standard element order while the rest of the Document keeps its bytes.

  保真修改层新增 `set-outlines`，可整体替换文档的标准大纲（`Document/Outlines`）：条目带标题、点击跳转到 XYZ 目标和子项，按标准元素顺序写入，文档其余内容逐字节保留。

- Add shape adjustments and stacking: `setShapeAdjustments` changes preset adjustment values, `arrangeShape` brings a shape to the front or sends it beneath the body text, and `replace-paths` accepts `placement: "back"` to paint paths first on a page.

  新增形状调节与层次：`setShapeAdjustments` 修改预设调节值，`arrangeShape` 把形状置于顶层或置于正文之下，`replace-paths` 支持 `placement: "back"` 把路径画在页面最底层。

- Let `insert-image` draw an existing document image resource by `resourceId` instead of storing new bytes, so many pages can show one stored picture. Such an image can also be placed by `pagePath`, beneath or above everything else on the page.

  `insert-image` 可以用 `resourceId` 引用文档中已有的图片资源而不另存图片数据，多页共用一份图片。这种插入也可以只给 `pagePath`，把图片放在页面最底层或最顶层。

- The OFD editor now breaks and places paragraph lines with the text engine Classic uses, so text Classic exported keeps its look when someone starts editing it, and character spacing is a text style written by Classic exports. Font evidence reports glyph advances.

  OFD 编辑器的段落断行与横向摆放改用 Classic 使用的文字排版引擎，Classic 导出的文字进入编辑时保持原样；字距成为文字样式，Classic 导出时写入。字体证据增加字宽。

- Render unverified electronic-seal appearances from SES 1, 4 and 5 structures, including PNG, JPEG and single-page embedded OFD content. Respect signature placement and clipping, isolate embedded resources and editable identities, retain original source bytes, and report unsupported or damaged appearances without hiding page content.

  支持显示 SES 1、4、5 结构中的未验签印章外观，包括 PNG、JPEG 和单页嵌入 OFD。遵守签章位置与裁剪，隔离内部资源和编辑身份，保留原件字节；不支持或损坏的外观明确报告，正文仍可显示。

- Show signature details: verification results now carry the host's certificate chain and revocation answers, the seal maker certificate and the seal validity period. The view can draw each seal as it appears on the page and scroll to and highlight a chosen seal, for a panel that lists every seal with its signer, signing time, certificate, algorithm and verification result.

  展示签章详情：验签结果新增接入方给出的证书链与吊销结论、制章人证书和印章有效期。视图可以按页面上的样子绘制每个印章，并滚动到选中的印章加以高亮，用于在面板中列出每个签章的签名人、签署时间、证书、算法和验签结果。

- Read the key usage declared by signer certificates, such as digital signature and non-repudiation, so signature details can show what a certificate may be used for.

  读取签名者证书声明的密钥用途（如数字签名、不可否认），供签名详情显示证书可用于哪些用途。

- Signatures that unsaved edits would break are now shown before saving. `OFDSourceDocument.pendingEntryPaths()` lists the package entries that saving the revision rewrites, without serializing them. `readOFDSignatureProtection` lists the files each signature protects, and `ofdSignaturesBrokenBy` compares the two. `OFDSignatureMarksView.setPending` labels the affected valid signatures "保存后失效" in amber, and undo clears the label. The OFD demo shows the same state in its signature list, and asks once before the first save that breaks signatures. After saving, the result again comes from verifying the stored file.

  保存前即可看到未保存的修改会让哪些签名失效。`OFDSourceDocument.pendingEntryPaths()` 列出保存这个修订会改写的包内文件，不需要序列化。`readOFDSignatureProtection` 列出每个签名保护的文件，`ofdSignaturesBrokenBy` 对二者求交集。`OFDSignatureMarksView.setPending` 把受影响的有效签名标为琥珀色“保存后失效”，撤销后恢复。OFD 演示的签名列表显示同样的状态；第一次会让签名失效的保存前会先询问。保存后，结果仍以对存下的文件验签为准。

- The appearance shown for a signature in a host's list draws the seal alone instead of the page area under it; scene graphics that come from a `StampAnnot` name it in `stamp`, and page thumbnails can paint only chosen graphics. Signature verification checks the signer certificate's validity against `SignatureDateTime` when the signed value carries no signing time, or one not written as an ASN.1 time.

  签名列表中的签名外观只绘制印章本身，不再带上印章下方的页面内容；来自 `StampAnnot` 的场景图元在 `stamp` 中注明所属签章，页面缩略图可以只绘制指定图元。签名值中没有签名时间或其不是 ASN.1 时间格式时，验签按 `SignatureDateTime` 核对签署者证书有效期。

- Signature verification applies the validity rules of GB/T 38540 7.3 and GB/T 20520: the signer must be listed in the seal, signing must fall within the seal's validity and the signer certificate's, certificates must allow signing, the seal's creation must fall within the maker certificate, a timestamp must not precede the signing time and its authority must declare the timestamping purpose. Definite failures report the new status `invalid`; hosts are also asked about the seal maker's certificate, whose result is kept as `makerCertificateCheck`. Test signers can declare the timestamping purpose with `timestamping`, and test signers and seals can start their validity in the past with `validFrom`. Validity is judged at the signing time, so a document signed before its certificate expired stays valid.

  验签按 GB/T 38540 7.3 与 GB/T 20520 核对有效性规则：签章者须在印章的签章者列表中，签章时间须在印章与签章者证书有效期内，证书须允许签名，制章时间须在制章者证书有效期内，时间戳不得早于签章时间且时间戳机构证书须声明时间戳用途。确定的失败报告为新状态 `invalid`（无效）；也会向接入方询问制章者证书，结果记在 `makerCertificateCheck`。测试签名人可用 `timestamping` 声明时间戳用途，测试签名人与测试印章可用 `validFrom` 指定过去的有效期起点。有效性按签章时间判断，证书过期前签署的文件仍然有效。

- Verify OFD signatures: the new `@quirekit/ofd/security` entry recomputes the digest of every protected file and checks GB/T 38540 and GM/T 0031 electronic seals and CMS signatures with built-in SM2/SM3 and RSA/SHA-256, reporting each signature as valid, modified after signing (with the changed files) or unverifiable (with the reason). Hosts can add or replace algorithms and decide certificate trust. Signed documents open read-only and can be edited after confirmation like archived ones; saving keeps every signature record untouched, so verification then reports the change. The editor marks each seal with its verification result.

  验证 OFD 签名：新增的 `@quirekit/ofd/security` 入口重算每个受保护文件的摘要，用内置的 SM2/SM3、RSA/SHA-256 校验 GB/T 38540 与 GM/T 0031 电子签章及 CMS 签名，逐个报告“有效”“签后被改”（列出被改文件）或“无法验证”（附原因）。接入方可以添加或替换算法，并自行判断证书是否可信。带签名的文件以只读方式打开，像归档文件一样确认后可以编辑；保存时签名记录原样保留，之后验签会报告改动。编辑器在每个签章上标出验签结果。

- Complete seal placement and signing: saved placements follow page changes in the same undo step (riding seals re-slice, every-page seals keep their page rule, seals snapped to signature areas follow them, seals on deleted pages are removed); handwritten signatures scale proportionally with `scaleOFDSealGroup`; signing can be cancelled through an `AbortSignal` that also reaches the signing service. Verification now follows the order of GM/T 0099 7.2.7: the signed value against the signature description first, then the protected files.

  完善盖章与签署：已保存的章位随页面变化在同一撤销步中更新（骑缝章重新切片，每页同位置章按页面规则重算，吸附签署区的章跟随签署区，所在页被删除的章被移除）；手写签名可用 `scaleOFDSealGroup` 等比缩放；签署可通过 `AbortSignal` 取消，取消信号同时传给签署服务。验签次序改为 GM/T 0099 第 7.2.7 条规定的：先核对签名值与签名描述，再比对受保护文件。

- Sign OFD documents: `prepareOFDSignature` writes a new signature (signature list, protected-file digests, appearances) except for its value, and `completeOFDSignature` adds the value returned by a signing service. Values can come whole from the service, or be assembled as GB/T 38540 electronic seals or CMS SignedData (SM2 or RSA) around a signing function. Later signatures only add files, so earlier signatures stay valid unless their signer forbade further signing; signatures can depend on another (`Relative`). Seal placements can be exchanged as JSON whose stamps match `StampAnnot` field for field. Software SM2 keys and self-signed test signers and seals are included for tests.

  签署 OFD 文档：`prepareOFDSignature` 写入新签名（签名列表、受保护文件的摘要、签章外观），只差签名值；`completeOFDSignature` 填入签署服务返回的签名值。签名值可以由服务整体返回，也可以围绕签名函数组装为 GB/T 38540 电子签章或 CMS SignedData（SM2 或 RSA）。后续签署只新增文件，先前的签名保持有效，除非其签署人禁止再签；签名可以依附于另一个签名（`Relative`）。章位可以用 JSON 交换，其中每个章位与 `StampAnnot` 逐字段对应。另附 SM2 软件密钥，以及仅供测试的自签名签名人和印章。

- More signing options: signing can store the issued seal as a separate `Seal.esl` and add a timestamp from the signing service, SignedData carries timestamp tokens as an unsigned attribute, and `createOFDTestTimestamper` issues RFC 3161 test tokens. Seal sources and the signing service register through `Signing.configure({ sources, service })` and are read back with `readOFDSigning(editor)`.

  更多签署选项：签署时可另存 `Seal.esl` 电子印章文件，并向签署服务申请时间戳；SignedData 以未签名属性携带时间戳令牌；`createOFDTestTimestamper` 生成 RFC 3161 测试时间戳。印章来源与签署服务经 `Signing.configure({ sources, service })` 注册，用 `readOFDSigning(editor)` 读回。

- SM2 SignedData signatures write signer info version 2, as GB/T 35275-2026 requires, and test seals name their image type in capitals (`PNG`, `JPG`) as GB/T 38540 does. Signatures of either version still verify.

  SM2 数字签名（SignedData）的签名者信息版本号按 GB/T 35275-2026 写为 2，测试印章的图像类型按 GB/T 38540 的写法用大写（`PNG`、`JPG`）。两种版本号的签名都照常验证。

- Render supported single-page TIFF resources, open them in the picture preview, and preserve the source image when saving OFD.

  显示受支持的单页 TIFF 资源，「查看图片」可以打开预览，保存 OFD 时保留原始图像。

- Read the producer declared in a document's information through `source.creator(documentPath)` without treating it as proof of origin.

  通过 `source.creator(documentPath)` 读取文档信息中声明的生成软件，不将其视为来源证明。

- Applying source changes is faster on long documents: custom-data entries are read once per version, custom-data writes no longer rebuild the whole source graph, and pages that did not change are not walked again for ID checks.

  长文档应用源改动更快：自定义数据条目每个版本只读一次，写自定义数据不再重建整个源图，未变化的页不再为 ID 校验逐元素遍历。

- `subsetOFDFont` can keep the source glyph numbering (`retainGlyphIds`) and extra glyphs by ID (`glyphIds`), so documents whose text addresses glyphs through glyph transforms stay correct after their embedded fonts are subset.

  `subsetOFDFont` 可保留原字形编号（`retainGlyphIds`）并按编号保留额外字形（`glyphIds`），使文字经字形变换按编号引用字形的文档在内嵌字体子集化后仍然正确。

- Font subsetting now finds its WebAssembly runtime when an application bundles this package from source. The runtime location was chosen from the module URL, which a bundler changes, so the runtime failed to load, every embedded font was written whole and a Classic OFD export grew from about 3 MB to 50 MB. Both possible locations are now tried in order.

  应用以源码方式打包本包时，字体子集化现在能找到它的 WebAssembly 运行时。此前运行时位置按模块地址判断，打包后地址改变导致运行时加载失败，所有嵌入字体都按整份写入，Classic 的 OFD 导出从约 3 MB 增大到 50 MB。现在按顺序尝试两个可能的位置。

- OFD text keeps bold and italic when the font has only a regular face. `drawText` accepts the standard `weight` and `italic` text attributes, and the renderer sets them whenever the requested emphasis is missing from the chosen face, so readers synthesize it instead of dropping it. Classic's editable OFD export now records paragraph alignment and indents read from the drawn lines, and character runs that differ in weight, slant, colour, size or font, so these survive editing in the OFD editor; Word documents are read section by section, with headers and footers kept as page content. The OFD editor exports `readOFDDrawnTextFormat`.

  字体只有常规字形时，OFD 文字也能保留粗体和斜体：`drawText` 支持标准的 `weight`、`italic` 文字属性，渲染器在所选字形缺少所需的粗细或倾斜时写出它们，由阅读器合成，不再丢失。Classic 的可编辑 OFD 导出现在会记录从版面读出的段落对齐和缩进，以及粗细、倾斜、颜色、字号或字体不同的行内片段，在 OFD 编辑器中编辑后仍然保留；Word 文档按分节读取，页眉页脚作为页面内容保留。OFD 编辑器导出了 `readOFDDrawnTextFormat`。

- Add native OFD table cell top, center and bottom alignment with opaque RGB or no fill. Preserve appearance through text growth, resizing, merging, splitting, row/column changes, undo and save/reopen, with shared placement for text, caret and selection. Provide mixed-aware view state and source-bound popup targets, and write fills as standard paths without remeasuring text.

  新增原生 OFD 表格单元格顶端、居中、底端对齐与纯色/无填充。文字撑高、尺寸调整、合并拆分、行列操作、撤销和保存重开均保留外观，文字、光标与选区共用定位结果。提供混合态读取及绑定来源的弹窗目标，底色输出标准路径且不重新测量文字。

- Add framework-independent OFD table row/column insertion and deletion, content-driven row heights, and last-cell Tab expansion. Preserve surviving cell identities and rich formatting through atomic native transactions, undo and reopening. Reuse shared grid tracks and text measurement, update only affected cell geometry during typing, and retain drafts when page space is insufficient. Native grid updates preserve paint and reject opaque path data.

  新增框架无关的 OFD 表格行列增删、内容撑高行及末格 Tab 扩行。存留单元格身份与富文本格式通过原子原生事务、撤销和保存重开保留；复用公共列轨道与文字测量，输入只更新受影响单元格几何，空间不足时保留草稿。原生网格更新保留绘制样式并拒绝覆盖不透明路径数据。

- An editable OFD package can receive a fresh document identifier when creating an independent document from a template. Other document metadata and native editing records are preserved.

  从模板创建独立文档时，可为可编辑的 OFD 分配新的文档标识，保留其他文档信息和原生编辑记录。

- The preservation entry can store images for template pages. A new `set-document-media` change adds a PNG or JPEG as a document media resource (a `MultiMedia` in `DocumentRes`, creating the resource dictionary when the document has none) or removes one with its file, refusing while any drawing or resource still references it. `set-page-template` accepts `images` drawn above its paths, each referencing a document media resource with its own transform and opacity; the scene paints them and the template fingerprint covers their bytes.

  保真修改入口可以为模板页存放图片。新增 `set-document-media` 变更：把 PNG 或 JPEG 写成文档级媒体资源（`DocumentRes` 中的 `MultiMedia`，文档没有资源字典时会新建），或连同媒体文件一起删除；仍有图元或资源引用时拒绝删除。`set-page-template` 新增 `images`，画在路径之上，每张图引用一个文档级媒体资源，并可设置变换与不透明度；场景会绘制这些图片，模板指纹也覆盖其字节。

- Let text replacements carry standard click actions (`URI` or a jump to a named bookmark) on each generated TextObject, replacing any copied from the template while the object stays editable, and add an `update-bookmarks` change that writes, moves or removes named XYZ bookmarks in `Document/Bookmarks` while keeping every other bookmark unchanged.

  文字对象替换可为每个生成的 TextObject 写出标准点击动作（`URI` 或跳转到命名书签），并替换模板带来的旧动作，对象仍可编辑；新增 `update-bookmarks` 变更，在 `Document/Bookmarks` 中写入、移动或删除命名的 XYZ 书签，其他书签保持不变。

- Keep text click actions ahead of fill colour when one replacement both links and recolours a TextObject.

  同一次替换既写出点击动作又修改填充色时，动作仍位于填充色之前。

- The scene entry adds `findOFDTextInkOverflows`, which lists text drawings whose glyph ink leaves their `Boundary`. Readers such as WPS clip a text drawing to its Boundary, so such ink is not shown. Glyph extents come from the embedded font, including a synthetic italic's slant, horizontal scale and the drawing's transformation; frames lower than the font's line height are treated as deliberate line clips and only checked sideways.

  场景入口新增 `findOFDTextInkOverflows`，列出字形墨迹越出 `Boundary` 的文字对象。WPS 等阅读器会按 Boundary 裁剪文字对象，越出部分不会显示。字形范围取自内嵌字体，计入合成斜体的倾斜、横向缩放与对象变换；比字体行高还矮的外框视为有意的行裁剪，只检查左右。

- Consecutive text drawing replacements in one change batch are prepared on one reading of the source and each page is written and read once, with the same bytes and the same refusals as applying them one by one, so edits that rewrite text on many pages apply much faster.

  同一批变更中连续的文字绘制替换在一次读取上依次规划，每页只写入、读取一次，输出字节与拒绝行为和逐个应用完全一致；改写多页文字的编辑应用得更快。

- Allow native text replacements to carry stroked decorations. The optional `strokes` field writes standard `Stroke="true"` PathObjects after the text, with `LineWidth`, native `DashPattern` and move, line or cubic Bézier subpaths in `AbbreviatedData`; owned decoration keys still replace them without accumulation. Existing rectangle decorations and the `replace-strokes` operation are unchanged.

  文字对象替换可携带描边装饰。可选字段 `strokes` 在文字之后写出标准 `Stroke="true"` 的 PathObject，含 `LineWidth`、原生 `DashPattern`，`AbbreviatedData` 中可包含 move、line 与三次贝塞尔子路径；归属的装饰键仍可替换且不会累积。既有矩形装饰与 `replace-strokes` 操作不变。

- The scene shows text whose first `TextCode` omits `Y`, as some producers write seals and rotated text, taking the missing coordinate as 0.

  首个 `TextCode` 缺少 `Y` 的文字（部分生产者写印章、旋转文字时如此）现在按坐标 0 显示，不再显示占位。

- Signature verification now checks timestamp tokens (the imprint must match the signature value and the authority's signature must hold) and walks the signer's certificate path, with an `issuers` option for host-supplied issuer certificates. SHA-384/512, RSA with SHA-384/512 and NIST-curve ECDSA are supported, so tokens from international timestamp authorities verify. `createOFDTimestampClient`, `createOFDTimestampRequest` and `readOFDTimestampResponse` obtain RFC 3161 tokens from an authority the host names.

  验签会核对时间戳令牌（消息印记须对应本签名值、机构签名须成立），并逐级核对签名人的证书链，可经 `issuers` 选项补充颁发者证书。新增 SHA-384/512、RSA-SHA384/512 与 NIST 曲线 ECDSA，国际时间戳机构的令牌也能验证。`createOFDTimestampClient`、`createOFDTimestampRequest` 与 `readOFDTimestampResponse` 可向宿主指定的机构申请 RFC 3161 时间戳。

- Viewer preferences no longer write `FitWindow` and `CenterWindow`, which `CT_VPreferences` in GB/T 33190 does not define and strict readers can refuse. The `fitWindow` and `centerWindow` options are deprecated: they are still accepted, have no effect, and will be removed.

  视图首选项不再写出 `FitWindow` 和 `CenterWindow`：GB/T 33190 的 `CT_VPreferences` 没有定义它们，严格的阅读器可能拒收。`fitWindow`、`centerWindow` 选项标为弃用：仍可传入但不起作用，之后会移除。

- Text watermarks now paint below the page content, above the background colour, in a background template layer, so body text stays fully legible. Template content layers carry their paint order as `Type`, `set-page-template` accepts `below` to order background templates, and a template whose paint order changes moves its declaration and page references; watermarks written in front of the content move behind it the next time they are set.

  文字水印改为画在页面正文之下、背景色之上，放在背景类型的模板层中，正文不再被遮盖。模板内容层以 `Type` 标明绘制顺序；`set-page-template` 新增 `below` 用于排列背景模板的先后；模板绘制顺序改变时同步改写声明与各页引用，旧文档中画在正文之上的水印在再次设置时迁到正文之下。

- Select the Word reader by file content, show an actionable message for encrypted inputs, and open readable protected Word documents as OFD copies that stay read-only after saving and reopening.

  按文件内容选择 Word 读取器，为加密文件提供可操作的提示，将可读取的受保护 Word 文档导入为只读 OFD 副本，保存重开后继续保留限制。

- OFD files written by other programs now display and edit better: pages turned with `Area/Rotate` show turned, annotation highlights drawn with a `BlendMode` blend with the text under them instead of covering it, and text whose font is named without an embedded file can be edited, measured and written with a host font that is embedded once. Generated table-of-contents and cross-reference anchors no longer appear in other readers' bookmark lists.

  其他软件生成的 OFD 显示和编辑更完善：用 `Area/Rotate` 旋转的页面按旋转显示；带 `BlendMode` 的高亮批注与下方文字混合，不再盖住文字；只记字体名、没有嵌入字体文件的文字也能编辑，用宿主字体测宽和写出，且只嵌入一份。目录和交叉引用生成的锚点不再出现在其他阅读器的书签栏里。

- The OFD writer now writes a jump to a declared bookmark as that bookmark's destination (`Goto` with `Dest`) instead of naming the bookmark. GB/T 33190 allows both, but some readers refuse a whole file when a jump only names a bookmark. The `goto-bookmark` action type is unchanged; a name the document does not declare is still written as a bookmark reference.

  OFD 写出器把跳到已声明书签的动作写成该书签的目标位置（带 `Dest` 的 `Goto`），不再只写书签名。GB/T 33190 两种写法都允许，但有的阅读器遇到只写书签名的跳转会拒绝打开整个文件。`goto-bookmark` 动作类型不变；文档未声明的书签名仍按书签引用写出。

- XML that the library itself wrote in an edit is no longer checked again for well-formedness when it is read back, by the source after each change or by the scene reader; content read from a package is still fully checked. Edits that rewrite many pages apply and repaint faster.

  本库在编辑中写出的 XML 在读回时（每次变更后的源文档重读与场景读取）不再重复做良构性检查，从文件读入的内容仍完整检查；改写多页的编辑应用与重绘更快。

- Validate complete baseline JPEG scans and supported JFIF fields for OFD-A archival evidence. Locate optional metadata still requiring review.

  OFD-A 归档预检核对基线 JPEG 的完整扫描和受支持的 JFIF 字段，并定位待核对的附加元数据。

- Normalize complete page areas during OFD-A export. Preserve the effective rectangles of each page when the document default changes, and report ambiguous inheritance before producing an archival file.

  导出 OFD-A 时整理完整页面区域。文档默认区域改变时保留每页原先生效的页面盒，继承关系无法确认时给出对应条款和文件位置。

- Verify supported static PNG resources in the OFD-A archive check, locate private PNG chunks, and report incomplete raster evidence.

  OFD-A 归档检查验证受支持的静态 PNG，定位私有 PNG 块，并报告证据不足的栅格资源。

- Add a host-owned signature and seal library with typed, drawn and cleaned-photo signatures, shared creation and management controls, ordinary image insertion in Classic and OFD, and certificate bindings that retain each library item's identity. Fill reserved placements at the chosen appearance’s physical size while retaining their identity and page-edge rules. Protect visible SignedData signature appearances, reject stale signing appearances, and support atomic floating-image insertion on empty OFD pages.

  新增由宿主持久化的签名与印章库，支持输入、手绘、照片去底签名，共享创建与管理界面，Classic 与 OFD 普通图片插入，以及保持库项身份的证书绑定。支持为已有预留章位选用图样，并保留身份与页边规则。数字签名外观随 SignedData 受到保护，拒绝使用已过期的签署图样，并支持在 OFD 空白页原子插入浮动图片。

## 0.0.3

## 0.0.2
