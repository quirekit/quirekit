# @quirekit/whiteboard-editor

## 0.5.4

### Patch Changes

- On phones, name the whiteboard's tool menu More when the host page shows the file commands itself.

  手机上由宿主页面显示文件命令时，白板右上角的工具菜单改名为“更多”，不再与“文件”菜单混淆。

- The whiteboard editor accepts `hints={false}` (`:hints="false"` in Vue) to leave out the drawing tips under the board. Zoom and view commands stay.

  白板编辑器新增 `hints`，设为 `false` 时不显示画布下方的操作提示，缩放等视图命令保留。

- Review transcribed equations beside their source strokes. Edit a fraction, root or script and save the selected lines as editable block formulas or LaTeX topics in QMind. Reopen a copy alongside the original note.

  白板可对照原迹逐行校正转写的公式，修改分数、根式和上下标。所选行可另存为可编辑的块文档公式或 QMind 中的 LaTeX 主题，修改后可回到原笔记对照。

- Turn whiteboard notes and matching QMind outlines into editable PowerPoint slides. Review page breaks, locate the original ink and keep text edits from an earlier presentation in a new copy.

  白板笔记和同源 QMind 提纲可导出为可编辑的演示文稿。支持调整分页、定位原迹，对照已有 PPTX 时可保留手改文字并另存副本。

- Open a multi-page PDF on a whiteboard, edit and save ink separately in a .qboard file, and export an annotated PDF copy that keeps the original text. Note references can return to the marked page and check the linked strokes.

  白板支持打开多页 PDF，在 .qboard 中分层保存原件与可编辑笔迹，导出保留原文的批注 PDF 副本。笔记可按引用返回原页，并核对关联笔迹。

- Labels on file relations now shrink with the cards when zoomed out, and adding several files no longer leaves them all selected.

  缩小白板时，文件连线上的标签跟着卡片一起变小；一次放入多份文件后不再全部选中。

## 0.5.3

### Patch Changes

- Relation lines on the whiteboard go around cards standing between two files, so a line no longer looks connected to a card it only passes. "Select connected files" in the card menu selects a whole flow. `fileSource.removed` tells the host which cards the user deleted and offers an undo for that deletion.

  白板上的引用线会绕开挡在中间的卡片，不再看起来像连到了它。卡片菜单新增“选中相连的文件”，一次选中整个流程。宿主可以通过 `fileSource.removed` 得知用户删掉了哪些卡片，并提供撤销。

- Keep file cards on the whiteboard when the object eraser passes over them. Ink drawn on a card is still erased, and a selected card is still removed with Delete.

  白板的对象橡皮擦经过文件卡片时不再把卡片擦掉。画在卡片上的笔迹仍然可以擦，选中卡片后按删除键仍然可以移除。

## 0.5.2

### Patch Changes

- File cards on a whiteboard can now load by themselves, with a thumbnail, a state such as pending updates, and your own commands in the toolbar. Double-click a card to open the original, or let people place several files at once. Pass `fileRelations` to show which file uses which, and drag from a card to connect two files. `getView` and `onViewChange` report the visible area while people pan and zoom.

  白板上的文件卡片可以自动显示内容，包括缩略图、待更新等状态，工具条里也能放宿主自己的操作。双击卡片直接打开原件，一次可以放入多份文件。传入 `fileRelations` 会显示文件之间谁引用了谁，从卡片拖线可以建立引用。平移和缩放时，`getView` 与 `onViewChange` 会给出当前可见范围。

## 0.5.1

### Patch Changes

- All 14 brushes, workshop tools, the collaboration client and diagram conversion now ship under MIT in `@quirekit/whiteboard-editor`. The default editor and static previews include every brush. Use `whiteboardExtensions` from `@quirekit/whiteboard-editor/extensions` to enable all tools. Existing `@quirekit/whiteboard-pro` imports remain compatible. AI notes retain their separate license.

  `@quirekit/whiteboard-editor` 现以 MIT 许可提供全部 14 种笔刷、工作坊、协作客户端和图表转换。默认编辑器与静态预览支持全部笔刷。从 `@quirekit/whiteboard-editor/extensions` 导入 `whiteboardExtensions` 可启用完整工具集。原有 `@quirekit/whiteboard-pro` 导入路径继续可用，AI 笔记仍单独授权。

- Choose **Append pages from file** in Commands to bring a second whiteboard into the current one. Its pages keep their drawings, images and linked text. Undo removes the whole batch and returns to the original page.

  在命令菜单选择「从文件追加白板页」，把另一份白板的所有页放到末尾，保留图画、图片和关联文字。撤销一次即可移除整批页面，回到原来的位置。

- Store large whiteboards by page with a portable .qbook format, migrate existing scenes, and recover saved or draft revisions. Browser hosts can open an account-scoped IndexedDB library that reuses untouched pages and images.

  白板支持按页存储和 .qbook 跨端交换，能迁移已有白板并恢复草稿或上一版。浏览器宿主可按账号打开 IndexedDB 文件库，保存时复用未修改的页面和图片。

- Search saved boards offline by file name, on-page text and linked notes. Enable automatic handwriting recognition per file, review and correct matches, and jump back to the original strokes. Incomplete or overlapping stroke references leave the page available for retry. Pause recognition or clear its local index at any time.

  本机文件现在支持离线搜索文件名、页内文字和关联笔记。可以为单份白板开启手迹自动识别，查看和校正搜索结果，直接跳回原笔迹，随时暂停识别或清除本机手迹索引。识别结果缺笔或重复引用时可以重试。

- Open Page options and choose Replay strokes to review new handwriting, scrub through a page or change speed. Older strokes stay visible. Saving preserves stroke timing. Local drafts also work on LAN pages without Web Crypto digest support, and oversize edits leave the previous page intact.

  在「页面选项」中选择「笔迹回放」，可以暂停、拖动进度或变速。新笔迹随文件保留书写时间，旧笔迹照常显示。局域网页面缺少浏览器摘要接口时也能在本机备份。修改超出白板容量时，保留上一次可保存的内容。

- Select one hand-drawn line, rectangle, ellipse, or diamond and choose **More selection actions → Convert to shape**. The result is editable and keeps its position, color, and line width. Undo restores the original stroke.

  选中一笔画出的直线、矩形、椭圆或菱形，在「更多选区操作」中选择「转为标准图形」。转换后可以继续编辑，位置、颜色和线宽保持不变。撤销即可恢复原始笔迹。

- Lasso strokes and choose Add linked text, or put a paragraph from an AI note on the board. Search for the text after reopening the file and choose Locate source to select the original objects. Only the chosen paragraph is copied.

  用套索圈选笔迹后可添加关联文字，也可以从 AI 笔记中把一个段落放回白板。重新打开文件后，搜索文字并选择「定位原迹」即可找到原对象。其他笔记仍保留在本机。

- Vue and React hosts can enable Local files for on-demand page editing, local drafts, explicit version recovery and portable book transfer. Conflicting edits can be saved to a separate file without replacing someone else's revision.

  Vue 和 React 白板可启用「本机文件」，按需打开页面、保留草稿、恢复历史版本并交换整册文件。遇到并发修改时可另存当前页，保留他人已保存的内容。

- Use saved fountain and ink brush outlines for selection and object erasing, including after resizing or rotation. Reject invalid eraser masks before opening the board.

  钢笔和毛笔在缩放、旋转后仍按保存的笔锋轮廓选择和擦除。打开白板前会拦截无效的擦除蒙版。

- Export selected note passages and tables as editable Block backups or Word documents. Compare a previously edited copy with the note, check the original handwriting beside the preview, and keep manual text and checkbox changes when saving a new copy.

  白板笔记可按段落和整表生成可编辑的块文档备份或 Word 文档。对照已编辑的副本时，可在预览旁查看原迹。另存副本默认保留手动修改的文字和待办勾选。

- Select an original stroke in the note comparison view to correct its passage. The editor checks every linked object's revision before moving the caret.

  在校对视图点击原笔迹即可修改对应段落。定位前逐一核对段落关联的所有原件版本。

- Turn handwritten notes into editable mind maps. Review the hierarchy, move branches, locate original strokes and compare a saved JSON copy without losing manual names or moves. Export XMind for sharing.

  手写笔记可生成可编辑的思维导图。预览层级、移动分支、定位原迹，对照已保存的 JSON 副本时保留手动改名和移动，也可导出 XMind。

- Export a private note with just its cited objects and images. Preview the file, keep only the note or append its originals as an undoable page with an editable local copy.

  支持将私有笔记和引用的原稿对象、图片一起导出。导入时可预览并只保存笔记，也可把原稿追加为可撤销的新页，继续校对本机副本。

- Export a handwritten table as an editable XLSX workbook. Preview numbers, dates, formulas and blank cells, then compare a previously saved copy to keep manual edits.

  手写表格可导出为可编辑的 XLSX 工作簿。预览数字、日期、公式和空单元格，对照此前的副本并保留手动修改。

- Whiteboard note recognition now checks the complete request size, splits large pages, and links each line to its strokes. Retry a failed region without resending completed work. The editor keeps the source in view during review. Hosts can run the same recognition session without a window.

  白板整理手稿时会检查完整请求大小，按版面分区识别大页，并保留每行与原笔迹的关联。某一区识别失败后可单独重试。校对时原稿会避开笔记面板。宿主也能在无窗口环境中使用同一套识别流程。

- Choose **Export all linked text** in Commands to collect confirmed passages across pages into a Markdown outline or, with the conversion extension, an editable XMind map. The export contains page names and linked text only.

  在命令菜单搜索「全板关联文字」，可以把各页已确认的段落汇总为 Markdown 大纲，安装转换扩展后还可以导出可编辑的 XMind 导图。文件只包含相关页名和关联文字。

- Export an editable whiteboard note with its task states and references, or share a readable Markdown copy. Preview a note before importing it. Place text from multiple selected paragraphs beside the original strokes and undo it in one step.

  白板笔记可以导出为保留勾选状态和原迹关联的可编辑文件，或直接阅读的 Markdown。导入前可以预览。跨段选中文字后可以批量放回原稿旁，一次撤销。

- Whiteboard notes, linked text and page or selection exports now use editable QMind files by default for mind maps. The web mind map editor opens and saves the same .qmind files as the native editor. Older JSON copies still work for comparisons. Choose XMind explicitly to export an exchange copy.

  白板笔记、全板关联文字、整页和选区导出思维导图时默认使用 QMind。网页导图编辑器可以打开并保存与原生编辑器互通的 .qmind 文件。旧版 JSON 副本仍能对照更新，选择 XMind 后才会导出交换副本。

- Keep the full selection legible when comparing a note with its source. The comparison outline leaves space around the original and hides resize controls until the comparison closes.

  对照笔记时，选框与原稿留出间隙，避免缩放手柄和属性栏遮挡笔迹。退出对照后恢复普通选区控件。

- Select replacement strokes when a note loses its source. Preview the affected references and save a separate copy while preserving the original note and drawing.

  笔记原迹失效时，可选中新笔迹，先核对受影响的引用，再另存关联副本。原笔记和白板保持不变。

- Prepare searchable passages from saved pages, verify original stroke revisions and apply corrections locally. Browser libraries keep the private index and per-book consent separate from exported drawings.

  支持从已保存的白板页提取可检索片段、核对原笔迹版本并在本机校正转写。浏览器按文件单独保存索引和授权，导出原稿不会携带这些数据。

## 0.5.0

### Patch Changes

- Professional brushes, workshop tools, format conversion, collaboration and AI notes use the Whiteboard license. The MIT editor continues to work without a key.

  专业笔刷、工作坊、格式转换、协作和 AI 手稿整理统一使用白板授权。MIT 编辑器仍可免授权码使用。

- Embedded whiteboards use shared preview actions and load the drawing editor on demand. On small screens the table toolbar follows the selected row so the following block stays accessible.

  内嵌白板共用预览操作，按需加载绘图编辑器。小屏幕下表格工具栏跟随选中行，避免遮挡下一个内容块。

- Keep diagram drafts editable after a save conflict in Vue and React. Mind maps restore the selected topics or annotation, including multiple visible topics through the optional selectTopics method. Both adapters use the same preview upload and revision checks for mind maps, flowcharts and whiteboards.

  Vue 和 React 嵌入式图形保存发生冲突时，草稿仍可继续编辑。思维导图会恢复选中的主题或标注，宿主也可通过可选的 selectTopics 方法同时选中多个可见主题。两套框架在思维导图、流程图和白板上共用预览上传和版本校验。

- Register toolbar plugins with the same command contract in Vue and React mind maps, flowcharts and whiteboards. Embedded diagrams can keep their commands when the title is hidden, and whiteboard file actions follow one layout policy on desktop and phones.

  思维导图、流程图和白板在 Vue 与 React 中使用同一套工具栏插件接口。嵌入图形时隐藏标题仍可使用工具，白板的文件操作在桌面和手机共用布局规则。

- Organize whiteboards into searchable pages in Vue and React, reuse editable layouts and stickers, point with a fading laser and preview erasures. Opt into AI suggestions for the current page. Save the whole board as .qboard or export a single .excalidraw scene or PNG. Existing single-page scenes keep their format. The legacy adapter refuses page collections to prevent losing other pages.

  Vue 和 React 灵感白板支持多页、搜索、可编辑模板和贴纸，新增渐隐激光笔、橡皮擦除预览和可选的当前页 AI 助手。可用 .qboard 保存整本，或单独导出一页 .excalidraw 和 PNG。原单页场景继续沿用原格式，旧版适配器拒绝打开页集以免丢失其他页。

- Vue and React now use QuireKit’s native infinite whiteboard for drawing, sticky notes, connected shapes, local assets, web cards and PNG previews. Existing whiteboard documents and supported .excalidraw scenes remain editable. The previous Excalidraw adapter remains available separately.

  Vue 和 React 默认使用 QuireKit 自研无限白板，支持手绘、便签、图形连线、本机素材、网页卡片和 PNG 预览。已有白板文档和受支持的 .excalidraw 场景仍可继续编辑，原 Excalidraw 适配器保留独立入口。

- Use shared file menus, appearance preferences and renderer choices in Classic. Word conversion notices no longer displace the document title. React workspaces now use the product toolbars, outlines and layout styles for block documents, Markdown, diagrams and tables. The React stylesheet entry points reuse the corresponding product CSS. The editor components remain available for embedding without a workspace.

  Classic 共用文件菜单、外观偏好与渲染方式，Word 转换提示不再挤占文档标题。React 的块文档、Markdown、图形及表格工作区复用产品工具栏、目录与布局样式。React 样式入口直接使用对应产品的 CSS，仍可单独嵌入不带工作区的编辑器。

- Use the same text diagram controller, source editor and styles in Vue and React. Share Word file filters, block formatting and insertion commands, table actions, whiteboard file handling, and spreadsheet structure and view controls. React also uses the product icons for slide actions and OFD formatting. Import `@quirekit/text-diagram-editor-react/styles.css` when embedding the diagram editor.

  Vue 和 React 复用同一套文本绘图控制器、源码编辑器和样式。两端共享 Word 文件筛选、块格式和插入命令、块表格操作、白板文件处理、电子表格行列与视图工具。React 的演示文稿操作与 OFD 格式工具也使用统一图标。嵌入 React 文本绘图时请引入 `@quirekit/text-diagram-editor-react/styles.css`。

- The whiteboard assistant retries interrupted downloads without reloading the board. It now distinguishes a blocked browser storage permission from a network failure.

  白板助手下载中断后可原位重试，保留当前画布。浏览器拒绝访问本机存储时，助手会单独提示如何恢复。

- Move and resize text while editing, restore automatic width, and resume matching local drafts in standalone boards. Phones use one header and a compact menu. Whiteboards now support object alignment, snapping, editable connectors, cropped images, SVG export, diagram and chart insertion, a command palette, a minimap and optional collaboration. Large boards draw and pick from a smaller set of nearby objects.

  白板文字可在编辑时移动、调宽并恢复自动宽度。独立白板自动接续同版本的本机草稿。手机将常用操作合并到顶栏，其余收进菜单。新增对象对齐、吸附、连线编辑、图片裁剪、SVG 导出、插入流程图与数据图表、命令菜单、小地图和可选协作。大画布绘制与点选会先筛选附近的对象。

- Choose from four pen presets, edit Excalidraw shape styles, and keep their appearance in exported images. Whiteboards also improve text placement, frame membership, asset insertion, page sorting and long page titles on desktop and touch screens.

  白板新增四种笔刷，可编辑 Excalidraw 图形样式并在图片导出中保留外观。桌面与触屏同步改善文字定位、分组框归属、素材插入、页面排序与长页名提示。

- Keep dragged artwork visible above the library until release. Right-click the canvas or a selection, or press and hold on touchscreens, to edit objects, paste at the pointer, or create notes. Draw curved and looping arrows, or reuse the three flourishes from the picnic board in the library.

  拖动素材经过素材库时也能看到跟手预览。在画布或选区上右键单击，触屏上长按，即可操作图形、在指定位置粘贴或新建便签。箭头工具新增弧线、卷曲和回旋样式，素材库也能直接找到野餐示例里的两款箭头和手绘圈线。

- Keep the zoom control visible on narrow multi-page boards. In spaces under 320 pixels wide, tap the page counter to switch pages.

  窄屏多页白板的缩放按钮现在能完整显示。白板宽度不足 320 像素时，点页码即可切换页面。

- Keep the final drag and resize position across pointer handoffs and embedded websites. Resize from edges and corners, move text while editing, resume drawing after undo, and switch or reorder pages directly. Both editors use shared color controls, taped sticky notes and a website preview that retains its place when the canvas zooms.

  修复指针捕获转移和经过嵌入网页时拖动、缩放中断或回弹的问题。支持从四边和四角调整尺寸、在输入中移动文字、撤销后继续绘制，以及直接翻页和拖动排序。两个编辑器共用取色组件和带胶带的便签，缩放画布时保留网页的阅读位置。

- Pan and pinch with two fingers without losing your selection. An overlapping touch no longer interrupts a pen stroke. On short landscape screens, the whiteboard moves controls to the sides and temporarily zooms out to keep the selection handles accessible.

  灵感白板支持双指平移和捏合缩放，同时保留选区。用手写笔绘制时，手指碰到屏幕不会打断当前笔迹。手机横屏空间不足时，工具移到两侧，白板临时缩小视图以露出选区手柄，空间恢复后回到原比例。

- Mark rectangles or frames as export regions to download one ZIP with a full-page PNG and a separate PNG for each region. Pages without regions still export as a single PNG. Whiteboard controls now follow the selection, text stays in place when editing starts, and asset creation and removal show a preview. AI drafts stay in the conversation for review, with page images matched to the draft and fewer duplicate error messages.

  将矩形或分区框设为导出分区，即可一次下载包含整页总览和各分区独立 PNG 的 ZIP。未设置分区的页面仍导出一张 PNG。白板工具栏跟随选区，双击编辑时文字保持原位，创建和删除素材时可核对缩略图。AI 草稿在对应回复中审阅，查看画面时匹配草稿页面，并减少重复的错误提示。

- Configure trusted whiteboard extensions in standalone, Vue and React workspaces. Add drawing tools, portable brushes, atomic commands, scoped tasks and file adapters. Keep the standard palette by default and leave tablet page controls accessible while drawing.

  独立工作区、Vue 和 React 可装配白板扩展，支持自定义工具、可移植笔迹、原子命令、限定范围的任务及文件读写。默认保留原工具组，平板绘图时可直接使用翻页栏。

- Add the optional FixedViewport extension for embedded writing surfaces. Wheel input scrolls the surrounding page and the host controls the view while people write.

  白板新增可选的 FixedViewport 插件。书写时画面保持固定，滚轮可以继续滚动外层页面，宿主仍可定位到指定书写格。

- Whiteboard help now lists common actions alongside the gesture for your mouse or touchscreen. Fixed boards omit pan and zoom. Escape closes help even when another board had focus.

  白板帮助按鼠标或触屏列出常用操作和对应手势。固定画布省略平移和缩放提示。同页有多块白板时，按 Esc 可关闭当前白板的帮助。

- Add seven brushes, pen-only writing, pressure and tilt controls, stabilization, hold-to-straighten, favorite pens and a partial eraser. Open and export editable PNG and SVG drawings, import sticky notes and embedded SVG images, use local drawing fonts, and edit additional Mermaid diagrams and multi-series charts. The standalone board supports encrypted editing and viewing invitations and offline use.

  新增七种笔刷、仅用笔书写、压感与倾斜调节、防抖、长按拉直、常用笔和局部擦除。支持导入导出可编辑 PNG 和 SVG、读取便签与内嵌 SVG、使用本地绘图字体，以及编辑更多 Mermaid 图表和多系列数据图。独立白板支持加密编辑邀请、只读分享与离线使用。

- Keep the brush and ink color buttons separate when selecting multiple strokes on a narrow whiteboard.

  窄屏白板选中多笔时，笔刷和颜色按钮不再互相遮挡。

- The whiteboard laser pointer now filters small hand tremors while keeping the tip at the pointer. Its smooth trail holds a consistent width as you draw and fades from the starting point without flashing on release.

  灵感白板的激光笔会滤去细微手抖，笔尖跟随指针。画圈和快速转弯时线条保持平滑、新画出的部分粗细均匀，轨迹从起笔处逐渐消退，停住再松手也不会闪回。

- Swipe or use the arrows to browse whiteboard properties on one row. Collapse the row to the screen edge to keep drawing. Move a lasso selection from anywhere inside the loop, including gaps between strokes. Adjust the size of either eraser. Scrolling a nearby toolbar no longer cancels a long press on the canvas.

  白板属性栏在窄屏上保持单行，可横滑、点箭头翻页或收至右侧。套索圈选后，拖动圈内空白也能移动选区。对象和像素橡皮擦都能调大小。旁边的工具栏滚动时，画布上的长按仍然有效。

- Distinguish front and back with directional icons, move grouped shapes one layer at a time, and find text across pages. Compact screens now have labelled drawing tools and selection actions. Vue and React hosts can supply file references or approved image copies and capture a board, page or selection with its matching preview.

  灵感白板用方向图标区分置顶与置底，支持成组图形逐层移动、跨页搜索文字，并在小屏提供带名称的绘图工具和选区操作。Vue 和 React 宿主可按需接入文件引用或获准复制的图片，分别获取整板、当前页或选区及其对应预览。

- Drag library items onto the whiteboard with a live preview, or press and hold to place them on touchscreens. Three editable sticky notes now include translucent tape, also available separately. The library and canvas adapt to narrow windows and screen rotation.

  灵感白板支持把素材直接拖到画布指定位置，拖动时可以预览，触屏可长按拖放。新增三款带半透明胶带的可编辑便签，胶带也能单独使用。素材库和画布会适应窄窗口和横竖屏切换。

- Whiteboards now include local help, a searchable library with reusable shapes and personal collections, and website cards. Save and restore cards without opening the site. Interactive previews require a user action and respect the host’s allowed origins. Older readers need an update to open editable boards containing web cards.

  白板新增本地帮助、可搜索的内置与个人素材库，以及能保存和恢复的网页卡片。网页预览需主动加载，并遵循宿主允许的来源。旧版读取器需升级后才能打开含网页卡片的可编辑白板。

- Whiteboard extensions can run cancellable tasks on the current page or selection and link results back to unchanged source objects. The AI runtime can organize an isolated snapshot into paragraphs and tasks using the configured vision model.

  白板扩展可针对当前页或选区执行可取消的任务，并从结果定位到尚未变动的原稿对象。AI 运行时可通过已配置的视觉模型，将独立快照整理为段落和待办。

- The default whiteboard now includes five brushes. Install ArtisticBrushes from @quirekit/whiteboard-pro for the other nine. New fountain and ink brush strokes carry portable contours. Unavailable textures use a simplified preview and keep their original samples.

  默认白板提供五种画笔。安装 @quirekit/whiteboard-pro 的 ArtisticBrushes 可使用另外九种。新画的毛笔和钢笔笔迹会保留笔锋轮廓。未安装纹理笔刷时显示简化笔触，原始采样保留。

- Whiteboard page options now open beside the page controls on desktop and in a bottom sheet on small screens. Choose Rename to edit the title. Deleting a page asks for confirmation, and canceling keeps the page overview and search in place.

  灵感白板的页面操作在桌面端贴近翻页栏展开，小屏上使用底部操作面板。选择重命名后才会进入输入框。删除前会确认页名，取消操作会保留页面总览和搜索结果。

- New ink brush and fountain pen strokes respond to pressure, tilt direction and writing speed. Lift gradually for a fine tip or finish with pressure for a full stop. Existing drawings keep their original appearance.

  白板毛笔和钢笔的新笔迹会随提按、倾斜方向和运笔速度变化。行笔时轻提可出锋，按住收笔可保留顿笔。已有笔迹保持原样。

- After drawing a stroke, you can adjust the width of the next stroke with the step buttons, a preset or the keyboard. Existing ink keeps its original width.

  画完一笔后，仍可用加减按钮、下拉选项或键盘调整下一笔的线宽。已有笔迹保持原来的粗细。

- Keep the brush toolbar visible while writing and prevent quick pen strokes from selecting interface text. Preserve turns and pressure in batched pen input. Prevent native tap highlights from lingering after choosing a brush or dismissing a picker or menu.

  连续手写时笔刷栏保持可见，快速落笔不再误选白板界面文字。浏览器合并上报笔迹时保留转折和笔压。切换笔刷、关闭选择器或菜单后，避免原生触摸高亮残留。

- Use one compact toolbar on phones to draw, open the page overview and adjust zoom. The active tool stays visible, and the full tool palette is a tap away. Laser strokes now follow a smooth, tapered curve without dark joints, even when the browser delivers sparse pointer events.

  灵感白板在手机上将页码、常用绘图工具和缩放比例合为一栏。点页码管理页面，点比例调整视图，从全部工具中选用的工具会显示在栏内。激光笔改为连续曲线，快速画圈时不再出现折线和深色接点，松手后轨迹逐渐收细消失。

- Choose the object eraser to remove entire objects or adjust the pixel eraser to trim handwriting. Separated pieces can be moved independently. Eraser settings persist on the device, and previews and image exports show the remaining ink.

  白板可选对象橡皮擦整项删除，也可调节像素橡皮擦的大小，局部擦除手写笔迹。擦断后的笔迹可以独立移动。设备记住上次的擦除方式和大小，预览与导出图片保留擦除效果。

- Whiteboard toolbar dropdowns for connectors, brushes and sticky notes now show the standard control border before hover in Vue and React.

  Vue 和 React 白板工具栏中的连线、笔刷与便签外观下拉框恢复了默认边框，鼠标移入前就能看清每个控件的范围。

- Keep the last shape tool within reach after drawing on a compact whiteboard. Hosts can follow tool and brush changes with the toolUpdate event.

  紧凑白板画完箭头或图形后，底栏保留刚用过的工具。宿主可通过 toolUpdate 事件同步当前工具和笔刷。

- Dropping library items on the whiteboard now works when the browser transfers pointer capture. The preview flags blocked locations and the canvas accepts drops along the library's outer padding.

  修复从素材库拖到画布时偶尔松手无响应的问题。紧贴素材库外沿也能放置，拖到无法放置的位置时会提前提示。

- Whiteboard rename dialogs in Vue, React and Markdown share validation, read-only handling and retry behavior. Renaming preserves the drawing.

  Vue、React 和 Markdown 中的白板重命名共用名称校验、只读判断和重试逻辑。修改名称会保留原有画面。

- Keep two-finger scrolling separate from zoom across floating controls. Select individual strokes inside frames, edit connector bends and ends, organize reusable groups, and choose sticky-note and web preview styles in Vue and React. The assistant now shows loading feedback immediately, reads the selected objects, lists supported operations, and automatically renders just the selection for visual requests, or the current page when nothing is selected. Applying edits still needs confirmation. Whiteboards, mind map relationships and text warping now share Bézier geometry.

  双指滚动经过悬浮工具栏时继续平移，捏合才缩放。Vue 和 React 白板支持在分区内框选线条、拖动连线端点和弯曲位置、分组整理收藏，以及切换便签和网页预览样式。AI 助手打开时立即显示加载状态，可读取选中的对象、列出支持的操作，模型看图时自动提供发送消息时的选区，仅在未选中对象时提供本页。应用修改仍需确认。白板、导图关系线和艺术字共用贝塞尔几何计算。

- Import and export editable topic diagrams and Markdown whiteboard blocks. Present pages or export regions, sketch with pencil, calligraphy and watercolor brushes, and review a board with anchored comments and timed votes. Workshops use a full-width bottom drawer on phones and can connect through a host-provided WebSocket.

  支持在白板、主题导图和 Markdown 白板块之间转换，按页面或导出分区演示，新增铅笔、书法笔与水彩笔。工作坊支持对象评论、回复和限时投票，手机端使用贴边底部抽屉，宿主可接入 WebSocket 协作。

- Install Workshop, Collaboration or Conversion to add comments and votes, shared editing or professional diagram formats. The default editor preserves workshop data and still supports Markdown outlines.

  按需安装 Workshop、Collaboration 或 Conversion，可开启评论与投票、协作编辑或专业图表转换。基础编辑器保留工作坊数据，继续支持 Markdown 大纲。

- Whiteboard plugins can use `addWritingAreas` to keep each stroke inside its starting cell. Strokes started outside the cells leave no mark. The same boundaries apply to live ink, saved strokes and exported images.

  白板插件可用 `addWritingAreas` 划定书写格。格外起笔不留墨，格内起笔写到格边就停。书写预览、保存的笔迹和导出图片都保留相同的边界。

## 0.4.0

### Patch Changes

- Text diagram and whiteboard hosts may accept a save asynchronously: `commit` can return a promise, and the dialogs keep the draft open until the host has decided.

  文本绘图与白板的宿主可以异步接受保存：`commit` 可返回 Promise，对话框会保留草稿，直到宿主给出结果。

- Find import and export under File across editors. Format icons, extensions and scope notes make it easier to choose the right output. Narrow workspaces can navigate one menu at a time. Block asks before replacing content, Sheets also exposes data import and print settings under File, and slide tabs no longer cover file actions. Markdown keeps the search when returning to the mobile Insert menu. Common editing and embedded workspace controls use consistent icons.

  各编辑器统一从“文件”进入导入和导出。格式图标、扩展名和范围说明帮助区分输出内容，窄屏可逐层选择和返回。Block 在替换正文前确认，表格可从文件菜单导入数据和打开打印设置，演示文稿的任务页签不再遮挡文件入口。Markdown 手机端返回“插入”菜单时保留搜索词。常用编辑操作与嵌入工作区同步对齐图标。

- Editor toolbars, context menus and embedded workspaces now use consistent names and icons for common actions. Touch menus keep file details and explain unavailable actions. Markdown supports arrow-key navigation through the style selector, Classic keeps the return action available in narrow review previews, and cutting selected OFD text removes the selection and supports undo.

  编辑器的工具栏、右键菜单和嵌入工作区统一了常用操作的名称与图标。触控菜单保留文件信息并说明不可用原因。Markdown 可用方向键在文字样式与相邻按钮间移动，Classic 窄屏只读预览可直接返回审阅，OFD 剪切正文选区后会移除原文并支持撤销。

- Editor workspaces use thin borders on persistent toolbars and theme their native scrollbars. Panel close icons line up with the content edge. Classic uses a narrower style field and tighter outline spacing. Block menus align search, shortcuts and commands, keep the full palette visible and place the color confirmation beside Back.

  编辑器的常驻工具栏使用细边框，原生滚动条跟随主题，侧栏关闭图标与内容边缘对齐。Classic 收窄段落样式框并缩小大纲标题间距。块菜单对齐搜索、快捷操作和命令图标，色板完整展开，精确选色的确认操作移到返回按钮同一行。

- On phones, mind maps, flowcharts, whiteboards, data views and text diagrams open in full-screen workspaces with persistent save controls. The spreadsheet function library and column options open from the bottom and let you return without losing the current search or selection. Narrow editors keep more room for the document, slide or drawing. This update also improves color-picker focus, custom table sizes, keyboard navigation for custom slide shows and English drawing controls.

  手机上的思维导图、流程图、白板、多维表格和文本绘图改为全屏编辑，保存或应用按钮保持可见。表格函数库和列选项从底部打开，返回时保留搜索内容或原选区。窄屏下为正文、幻灯片和画布留出更多空间，同时改进选色后回焦、自定义插表、放映列表键盘操作和英文绘图控件。

## 0.3.3

## 0.3.2

## 0.3.1

## 0.3.0

## 0.2.1

## 0.2.0

### Patch Changes

- Dialogs gain a `max` size that fills the viewport and leaves a 32px margin on every side. Mind maps, whiteboards, flowcharts, data views and text diagrams opened from a document now use it, so their editors take the whole dialog.

  对话框新增 `max` 尺寸：占满视口，四周各留 32px。从文档中打开的思维导图、白板、流程图、多维表格和文本图表改用它，编辑区占满整个弹窗。

## 0.1.0

## 0.0.3

## 0.0.2
