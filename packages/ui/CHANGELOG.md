# @quirekit/ui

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
