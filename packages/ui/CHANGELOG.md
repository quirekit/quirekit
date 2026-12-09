# @quirekit/ui

## 0.3.3

### Patch Changes

- Mind map topics can carry an XMind flag and free-text labels, drawn on the map and kept through XMind import and export, the clipboard and Agent edits. The toolbar gains Markers, Labels and Content buttons that open the topic content panel directly; the UI library adds a tag icon, and its Select no longer lengthens a scrolling container.

  思维导图主题可以设置 XMind 旗帜和文本标签，画在导图上，并在 XMind 导入导出、剪贴板与 Agent 编辑中保留。工具栏新增“标记”“标签”“内容”按钮，直接打开主题内容面板；组件库新增标签图标，下拉选择不再撑长外层滚动区域。

- Hosts can offer topic types with display names and suggested labels to the mind map editor. The type field becomes a searchable list that also accepts new types, topics show a type's display name, and type, reference and properties move into a folded Advanced section. Combobox options now show their descriptions.

  接入方可以为思维导图编辑器配置带显示名的主题类型和常用标签。类型改为可搜索、也可输入新值的下拉框，节点上显示类型的显示名；类型、引用与属性收进默认折叠的“高级”区域。下拉搜索框的选项现在会显示说明文字。

- Activate outline destinations on every title click or keyboard confirmation. The disclosure arrow controls expansion, and TreeView can opt into expanding on a title click.

  每次点击目录标题或用键盘确认时都跳到对应位置。左侧箭头控制子项的展开和收起，TreeView 可显式启用点击标题时同时展开。

## 0.3.2

### Patch Changes

- Activate outline destinations on every title click or keyboard confirmation. The disclosure arrow controls expansion, and TreeView can opt into expanding on a title click.

  每次点击目录标题或用键盘确认时都跳到对应位置。左侧箭头控制子项的展开和收起，TreeView 可显式启用点击标题时同时展开。

## 0.3.1

## 0.3.0

### Patch Changes

- Show General alignment with a shared cell icon. Reflect the selection's horizontal and vertical alignment independently in the workbook ribbon, including ranges with mixed alignment.

  为常规对齐补充公共单元格图标。表格功能区分别显示选区的水平和垂直对齐状态，并识别各方向的混合设置。

## 0.2.1

## 0.2.0

### Patch Changes

- AI settings are rebuilt around providers. A settings dialog lists each provider on one line with its mark and status; a provider is added by picking it from a list with logos, signing in where the provider allows it or pasting a key, and its address, protocol and models sit under collapsed custom settings. A QuireKit AI Host is added the same way. Each provider saves on its own and the application reconnects once when the dialog closes. Provider plugins can carry a `logo`, and `QuireSelect` gains a `leading` slot for an icon before the value. The model menu becomes two levels: it shows the model and thinking level, and opens a searchable model list or the levels in place.

  AI 设置改为按服务商组织：设置弹窗里每个服务商一行，显示标志和状态；添加时从带标志的列表选择服务商，可登录的直接登录，否则填写密钥，接口地址、类型和模型收在“自定义设置”里；QuireKit AI Host 也用同样方式添加。每个服务商单独保存，关闭弹窗时才重新连接一次。服务商插件可以带 `logo`，`QuireSelect` 新增 `leading` 插槽，用来在值前显示图标。模型菜单改为两级：第一级显示模型和思考强度，点开后在原位置显示可搜索的模型列表或思考档位。

- Dialogs now keep a fixed size by default, so switching tabs, revealing sections or loading results no longer makes them grow; extra content scrolls inside the body. `size` offers four fixed presets (`mini` 360 × 240, `small` 480 × 360, `medium` 640 × 480 as the default, `large` 880 × 640) plus `auto`. `width` and `height` override one dimension, and `height="auto"` keeps a preset's width while the height follows the content, which suits confirmations and short forms. The editors' dialogs were reviewed and given the size that fits their content.

  对话框默认固定大小：切换选项卡、展开区块或加载结果时不再变高，多出的内容在正文内滚动。`size` 提供四档固定尺寸（`mini` 360 × 240、`small` 480 × 360、默认 `medium` 640 × 480、`large` 880 × 640）和 `auto`；`width`、`height` 可单独覆盖一维，`height="auto"` 保留预设宽度、高度随内容，适合确认和短表单。各编辑器的对话框已逐个调整到合适的尺寸。

- Dialogs gain a `max` size that fills the viewport and leaves a 32px margin on every side. Mind maps, whiteboards, flowcharts, data views and text diagrams opened from a document now use it, so their editors take the whole dialog.

  对话框新增 `max` 尺寸：占满视口，四周各留 32px。从文档中打开的思维导图、白板、流程图、多维表格和文本图表改用它，编辑区占满整个弹窗。

- The icon catalog adds `animation` (an object with a motion trail), `animationEntrance`, `animationEmphasis` and `animationExit` (an arrow into a box, a box with rays, an arrow out of a box), `slideTransition` (one slide in front of another), `freehand` (a drawn curve) and `editPoints` (an outline with its vertices) for presentation editors.

  图标库新增 `animation`（带运动尾迹的对象）、`animationEntrance`、`animationEmphasis`、`animationExit`（箭头进框、方块加光芒、箭头出框）、`slideTransition`（前后叠放的两张幻灯片）、`freehand`（手绘曲线）与 `editPoints`（标出顶点的轮廓），供演示文稿编辑器使用。

- The icon catalog adds `chartScatter`, `chartRadar` (a data polygon inside a pentagon grid) and `qrCode`, so chart menus can mark every chart kind and editors can offer QR codes.

  图标库新增 `chartScatter`（散点图）、`chartRadar`（五边形网格中的数据多边形）与 `qrCode`（二维码），图表菜单可为每种图表配图标，编辑器可提供二维码入口。

- Adds the `designTheme` icon for theme galleries.

  新增用于主题库的 `designTheme` 图标。

- Adds object tool icons for shape, picture and text styling, table cell margins and chart tools.

  新增对象工具图标：形状、图片与文字的样式和效果，单元格边距与图表工具。

- Adds presentation icons: color scheme, background style, slide size, slide sorter, notes page, gridlines, guides, presenter view, laser pointer, pen, highlighter, eraser and export.

  新增演示类图标：配色方案、背景样式、幻灯片大小、幻灯片浏览、备注页、网格线、参考线、演讲者视图、激光笔、画笔、荧光笔、橡皮擦与导出。

- Adds the `textAutoFit` icon for text box autofit menus.

  新增用于文本框自动调整菜单的 `textAutoFit` 图标。

- Adds the `textBoxVertical` and `textDirectionVertical` icons for vertical text boxes and text direction menus.

  新增 `textBoxVertical` 与 `textDirectionVertical` 图标，用于竖向文本框和文字方向菜单。

- Sections can show line numbers and place their text vertically on the page as in Word: line numbers restart on each page or section or run through the document, show every Nth line from any start and can be left out for single paragraphs; text can be centered, bottom-aligned or justified between the margins. Both paint in Canvas and SVG, are set from the Page tab, the paragraph settings or the AI, and round-trip through DOCX.

  分节可以像 Word 一样显示行号并设置页面垂直对齐：行号可每页、每节重新编号或全文连续，可从任意数字开始、每隔几行显示，并可让单个段落不参与编号；正文可在上下页边距之间居中、底端对齐或两端对齐。两者在 Canvas 与 SVG 中显示，可从“页面”功能区、段落设置或 AI 设置，并经 DOCX 往返。

- The mind map toolbar lays out its frequent actions as labelled buttons in the order people work — topic, subtopic (with parent and floating topics in its menu), relationship, summary, boundary, image, link, note, priority, style and structure — while the file menu, undo and redo stay icon-only like the other editors. A Pan / Select switch (H / V) chooses what dragging empty canvas does, "New from template…" and "Import…" are separate file menu items with import opening the file picker directly, editing commands live in the context menu, and narrow toolbars drop the text. New icons cover the mind map actions and marquee selection.

  思维导图工具栏把常用操作按使用顺序平铺成带文字的按钮：主题、子主题（父主题和自由主题在它的下拉里）、关联线、概要、外框、图片、链接、备注、优先级、样式、结构；文件菜单和撤销、重做与其他编辑器一致，只用图标。新增“拖动画布 / 框选”开关（快捷键 H / V），决定在空白处拖动时做什么；“从模板新建…”和“导入…”拆成文件菜单里的两项，导入直接打开选择文件的窗口；编辑类操作放在右键菜单；工具栏变窄时自动只显示图标。新增一组思维导图操作和框选图标。

- The expand and collapse branch icons use a boxed plus and minus, readable at toolbar size.

  展开、折叠分支图标改为方框加号与方框减号，在工具栏尺寸下清晰可辨。

- Mind map relationships can be drawn by selecting one topic, choosing Relationship and clicking the other topic. A panned canvas no longer jumps back when the drag is interrupted, the outline stays beside the canvas and collapses to a floating button, the toolbar has a single Select mode switch, and branch folding uses its own expand and collapse icons.

  思维导图选中一个主题后点“关联线”，再点击另一个主题即可连线；拖动画布被打断时不再跳回原位；大纲常驻画布左侧，可收起为左上角的浮动按钮；工具栏合并为一个“框选模式”开关；展开、折叠分支改用专门的图标。

- `QuireSlider` takes `hideLabel` for sliders placed under a field name of their own: the label stays as the thumb's accessible name but is not shown, and the header row disappears when the value is hidden too.

  `QuireSlider` 新增 `hideLabel`，用于外层已有字段名的滑块：标签仍作为滑块的无障碍名称，但不再显示；同时隐藏数值时不再占用表头行。

- A Splitter with `bordered` set to false also drops its page fill, on the root and its panels, so an application shell keeps its own surfaces. Bordered splitters look as before.

  `bordered` 设为 false 的 Splitter 同时去掉根与面板的底色，应用外壳保留自己的外观；带外框的 Splitter 外观不变。

- Toolbar now patches only the entries that changed: entries a host keeps by identity are skipped on re-render, and plain actions and toggles no longer redraw when only the context changes.

  工具栏只更新有变化的条目：宿主沿用原对象的条目在重渲染时跳过，普通按钮和开关在只有上下文变化时也不再重绘。

- A pressed toolbar split button now shows its pressed background across the whole button, arrow included.

  工具栏拆分按钮按下时，整个按钮（含下拉箭头）都显示按下背景。

- Vertical scroll areas fit their content to the viewport width, so long rows truncate instead of being cut off without a scrollbar.

  纵向滚动区域的内容宽度跟随视口，过长的行会省略显示，不再被截断且无法横向滚动。

## 0.1.0

### Patch Changes

- The block drag handle's appearance now ships with the UnoCSS preset instead of a component stylesheet, so its type mark and grip sit on the chip's centre line in every host. Hosts that consume the built `@quirekit/ui` package no longer render the marks three pixels high with a default outline button.

  块拖动手柄的外观改由 UnoCSS 预设提供，不再依赖组件自带的样式表，类型图标与拖动点在所有宿主中都位于手柄的中线上。使用 `@quirekit/ui` 构建产物的宿主不再出现图标偏高三像素、按钮带默认描边的问题。

- Show a filled stop control, keep multiline drafts editable during generation, and show answer code expanded. Chat preserves partial and historical replies, reports skipped edits and confirmed document changes in tool summaries, and lets users return an interrupted request to their draft.

  聊天生成时显示实心停止按钮并支持继续编辑多行草稿，回复中的代码默认展开。聊天面板保留中断和历史回复，在工具摘要中区分未执行的编辑、已写入的修改和结果未确认的操作，并支持将中断的原请求取回草稿。

- Refresh the document chat workspace in Classic and Markdown editors. Suggested tasks lead into an editable draft, and queued requests share the composer with model controls. Change reviews distinguish old and new text and let readers inspect accompanying formatting. Desktop text bubbles keep their copy action alongside the message, and the jump-to-latest button appears only when there is content below.

  更新 Classic 和 Markdown 编辑器的文档对话面板。任务建议可直接填入草稿，待发送请求和模型控件共用输入区。审阅卡区分修改前后的文字，附带的格式明细可展开查看。桌面端文字气泡的复制操作移到消息旁，只有下方还有内容时才显示回到最新按钮。

- The Classic edit bar puts undo and redo in the top bar, lists pictures, tables and links first under Insert, fills its panels with the desktop ribbon controls, opens font and size choices from the bottom; contributions can set `mobileOrder` and an item-level `mobile` placement.

  Classic 编辑栏把撤销、重做放到顶栏，插入面板先列图片、表格、链接，面板沿用桌面控件外观并连续排满，字体与字号从底部弹出选择；贡献可声明 `mobileOrder` 与控件级的 `mobile` 归属。

- On narrow screens Classic replaces its ribbon with the shared edit bar: Text, Paragraph and Insert open panels in the keyboard's place, every other task sits under More, and ribbon groups can declare `mobile: "text" | "paragraph"` to join a panel.

  窄屏下 Classic 用公共编辑栏取代功能区：文本、段落、插入打开的面板占用键盘的位置，其余页签放在“更多”里；功能区分组可用 `mobile: "text" | "paragraph"` 归入对应面板。

- Add a dedicated `documentOutline` icon and use it for every outline entry, so the outline no longer shares the tree icon with mind maps. Quire Mind shows its own mind-map mark.

  新增专用的 `documentOutline` 大纲图标，所有大纲入口改用它，不再与思维导图共用树形图标；Quire Mind 的标识改用思维导图图标。

- Make the flowchart editor direct: text and shape settings apply as you change them, new shapes open their text for typing, Enter or Escape finishes text editing, the context, arrange and connector menus show only what applies, the toolbar drops split color buttons and the drawing-style menu (now under File), and shortcuts show the viewer's own modifier key. Disabled menu submenus keep their disclosure mark.

  流程图编辑器改为直接编辑：文字与图形设置改动即生效，新建图形直接进入文字输入，Enter 或 Escape 完成文字编辑；右键、排列与连线菜单只显示可用的常用项；工具栏去掉拆分的颜色按钮，绘制风格移入“文件”菜单；快捷键按系统只显示一种修饰键。禁用的子菜单保留展开标记。

- The block handle stays in place while an input method is composing instead of disappearing until the text is committed; drags and menus wait for the composition to end. The handle also keeps its own size and corner radius, so a host theme with larger control heights or rounder surfaces no longer turns it into a pill.

  输入法组合期间块手柄保持显示，不再等到上屏才重新出现；拖动和菜单在组合结束后恢复。手柄的尺寸和圆角改为固定值，宿主主题调大控件高度或圆角时不再变成胶囊形。

- The insert button on empty lines keeps the same fixed size and corner radius as the block handle, so a host theme with larger control heights or rounder surfaces no longer turns it into a circle or shifts it off the line's center. Both rail buttons sit 4px further left, leaving a gap before the active block's background. `quireBlockHandleRadius` is exported for rail buttons that sit next to the handle.

  空行的插入按钮改用和块手柄相同的固定尺寸与圆角，宿主主题调大控件高度或圆角时不再变成圆形，也不再偏离行中心。块手柄和插入按钮整体左移 4px，不再贴着当前块的背景。新增导出 `quireBlockHandleRadius`，供手柄旁的边栏按钮使用。

- `QuireMenuGroup` titles accept `leading` and `trailing` slots, so a group can show its own mark before the title and a short status such as "Signed in" after it. The title truncates before the status does, and keyboard navigation and the accessible name still use `label` only.

  `QuireMenuGroup` 的分组标题新增 `leading` 和 `trailing` 插槽，可以在标题前放这一组的标记、在标题后放“已登录”这类简短状态。标题过长时先省略标题，状态完整显示；键盘导航和可访问名称仍只用 `label`。

- The mind map toolbar now opens templates, import, export and print from a leading ☰ file menu, keeps text only on "Add child", and shows the other tools as icons. New child and sibling topics open in text editing right away, the header can be hidden with `header: false`, and shortcuts show platform keys through the shared `formatQuireKitShortcut`.

  思维导图工具栏把模板、导入、导出和打印收进最左侧的 ☰ 文件菜单，只有“子主题”保留文字，其余按钮改为图标。新建子主题和同级主题后直接进入文字编辑；可用 `header: false` 隐藏标题栏；快捷键经共用的 `formatQuireKitShortcut` 按平台显示。

- Reuse the shared SVG surface and bounded font outlines for OFD text, paths, decorations, and selection while preserving native transforms and clipping. Expose isolated outline and formatting entry points, and share searchable document-font fields with Classic. Retain control focus during font updates and restore the text selection when returning from settings after undo/redo. Keep controlled Combobox labels in sync when asynchronous selections update their values and options together.

  OFD 文字、路径、装饰与选区复用公共 SVG 绘制和有界字形轮廓缓存，保留原生变换及裁剪。提供独立的轮廓与格式控件入口，与 Classic 共用可搜索的文档字体字段；字体更新时保留设置控件焦点，撤销重做后关闭设置恢复原文字选区。受控 Combobox 在异步选择同时更新值和选项后保持正确标签。

- `@quirekit/ui` no longer exports `./styles.css`: component styles come from `@quirekit/unocss-preset`, either as the precompiled `@quirekit/unocss-preset/quirekit.css` or through `presetQuireKit()`, and the export pointed at a file the build no longer produces. The MD Editor setup examples import `quirekit.css` instead.

  `@quirekit/ui` 不再导出 `./styles.css`：组件样式由 `@quirekit/unocss-preset` 提供，可以引入预编译的 `@quirekit/unocss-preset/quirekit.css`，也可以使用 `presetQuireKit()`；原来的导出指向一个构建已不再生成的文件。MD Editor 的接入示例改为引入 `quirekit.css`。

- Add `QuireEditBar`, a mobile edit bar whose panels take the keyboard's place, drawn with the same Toolbar controls as the desktop toolbar at a compact touch size; panel controls flow across groups and fill every full line.

  新增移动端编辑栏 `QuireEditBar`，点开的面板占用键盘的位置；面板沿用桌面工具栏的控件外观，按桌面比例放大到 40px，控件跨分组连续排布并排满每行。

- Add a Markdown icon and redraw the mind map icon as a root with branching topics; Splitter can drop its frame and radius with `bordered: false` when it lays out an application shell.

  新增 Markdown 图标，思维导图图标改为根节点向外分支的样式；分栏组件可用 `bordered: false` 去掉外框与圆角，用来铺满应用外壳。

- The task panel and the action directory get their layout from the style preset instead of component stylesheets, so hosts that use the built package lay them out correctly; a test keeps components under `@quirekit/ui/vue` free of `<style>` blocks.

  任务面板与操作目录的布局改由样式预设提供，不再写在组件样式里，使用构建产物的宿主也能正确排版；新增测试，保证 `@quirekit/ui/vue` 下的组件不带 `<style>` 块。

- Toolbar menus, selectors and popup disclosures can open as bottom sheets with `popupPresentation="bottom"`; the edit bar uses it for every second-level choice.

  Toolbar 的菜单、选择器和带弹层的展开按钮可用 `popupPresentation="bottom"` 从底部弹出；编辑栏的二级选择都采用这种方式。

- Toolbar entries accept `mobile: false` to stay out of mobile mode, in single-row items, groups and rows alike.

  Toolbar 条目支持 `mobile: false`：移动模式下不显示该条目，单行、分组与多行布局一致。

- Classic and Block editors now share the Markdown editor's block handle: one chip with a colored block-type mark and a muted grip. Classic shows its insert button only on empty paragraphs; other blocks insert through the handle menu. Dragging a block now shows the grabbing cursor everywhere. New `QuireBlockHandle` component.

  Classic 与 Block 编辑器的块拖拽手柄统一为 Markdown 编辑器的样式：一个按钮内显示带颜色的块类型标记和弱化的拖拽点。Classic 的插入按钮只在空段落显示，其他块通过手柄菜单插入。拖动块时光标始终显示为抓取状态。新增 `QuireBlockHandle` 组件。

## 0.0.3

### Patch Changes

- Bundlers can now drop components an app does not use: importing only the theme and icon providers from `@quirekit/ui/vue` no longer pulls in the form controls, prose elements, file upload and tags input.

  打包工具现在可以剔除应用没用到的组件：只从 `@quirekit/ui/vue` 引入主题和图标提供器时，不再连带打包表单控件、排版元素、文件上传和标签输入。

## 0.0.2

### Patch Changes

- Comment card buttons explain themselves with tooltips, and `QuireCommentAction` provides the same button for host actions.

  评论卡片上的按钮现在用 Tooltip 说明用途，`QuireCommentAction` 为应用自己的按钮提供相同的样式和提示。

- Coordinate rounded Segmented tracks with the selection radius and track inset, so custom themes with large group radii retain a consistent nested contour. Keep the optional square shape.

  圆角 Segmented 的外轨道半径与选中块、轨道内缩距离配对，使分组圆角较大的自定义主题仍保持协调的嵌套轮廓，保留可选直角外形。

- Hosts can add their own buttons to comment cards with the `actions` option of `mdComments`, and `QuireCommentThread` gains an `actions` slot in its header.

  应用可以通过 `mdComments` 的 `actions` 选项在评论卡片上添加自己的按钮，`QuireCommentThread` 的卡片头部也新增了 `actions` 插槽。

- MD Editor adds keyboard shortcuts for inline formats, headings, lists and the code block, shows each shortcut in the toolbar tooltips, and opens a shortcut reference with Mod-/ or the toolbar's keyboard button. Toolbar entries and Tooltip content accept a `shortcut` to display.

  MD 编辑器为行内格式、标题、列表和代码块加上快捷键，工具栏提示显示对应按键，按 Mod-/ 或点工具栏的键盘按钮可打开快捷键一览。工具栏条目与 Tooltip 内容新增 `shortcut` 用于显示按键。

- The README now shows the full standalone setup: the shared stylesheet, the icon and theme providers, and what single-script bundles must include.

  README 补充了不依赖现有应用的完整接入方式：公共样式、图标和主题 Provider，以及打包成单个脚本时需要包含的内容。

- Add a pill shape to Segmented that gives the track, selection indicator and hover surfaces complete semicircular ends. Keep the existing rounded-rectangle default and optional square appearance.

  新增 Segmented 胶囊外形，使轨道、选中块与悬浮区域的两端均呈完整半圆，保留现有圆角矩形默认值与可选直角外观。

- Add a plain Accordion variant that groups items with spacing instead of an outer frame and separators, while preserving keyboard navigation and the existing outlined default.

  新增 Accordion 无框外观，以间距代替外框和条目分隔线，保留键盘导航与现有默认描边外观。保留共享的键盘焦点反馈。

- Select items accept a `shortcut` shown beside the label, and MD Editor's text style menu lists the heading shortcuts.

  Select 选项新增 `shortcut`，显示在名称旁；MD 编辑器的文字样式菜单列出各级标题的快捷键。

- Add an opt-in square shape to Segmented so its track, selection indicator and hover surfaces share straight corners, while preserving the themed rounded default and existing interaction behavior.

  新增 Segmented 可选直角外形，使轨道、选中块与悬浮区域统一使用直角，保留现有主题圆角默认值和交互行为。

- Export `@quirekit/ui/styles.css` so the block handle and other components with their own styles render correctly from the published package.

  导出 `@quirekit/ui/styles.css`，使块手柄等自带样式的组件在发布包中也能正确显示。

- Classic and Block editors now share the Markdown editor's block handle: one chip with a colored block-type mark and a muted grip. Classic shows its insert button only on empty paragraphs; other blocks insert through the handle menu. Dragging a block now shows the grabbing cursor everywhere. New `QuireBlockHandle` component.

  Classic 与 Block 编辑器的块拖拽手柄统一为 Markdown 编辑器的样式：一个按钮内显示带颜色的块类型标记和弱化的拖拽点。Classic 的插入按钮只在空段落显示，其他块通过手柄菜单插入。拖动块时光标始终显示为抓取状态。新增 `QuireBlockHandle` 组件。
