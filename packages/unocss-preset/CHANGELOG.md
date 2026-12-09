# @quirekit/unocss-preset

## 0.3.3

## 0.3.2

## 0.3.1

## 0.3.0

## 0.2.1

## 0.2.0

### Patch Changes

- AI settings are rebuilt around providers. A settings dialog lists each provider on one line with its mark and status; a provider is added by picking it from a list with logos, signing in where the provider allows it or pasting a key, and its address, protocol and models sit under collapsed custom settings. A QuireKit AI Host is added the same way. Each provider saves on its own and the application reconnects once when the dialog closes. Provider plugins can carry a `logo`, and `QuireSelect` gains a `leading` slot for an icon before the value. The model menu becomes two levels: it shows the model and thinking level, and opens a searchable model list or the levels in place.

  AI 设置改为按服务商组织：设置弹窗里每个服务商一行，显示标志和状态；添加时从带标志的列表选择服务商，可登录的直接登录，否则填写密钥，接口地址、类型和模型收在“自定义设置”里；QuireKit AI Host 也用同样方式添加。每个服务商单独保存，关闭弹窗时才重新连接一次。服务商插件可以带 `logo`，`QuireSelect` 新增 `leading` 插槽，用来在值前显示图标。模型菜单改为两级：第一级显示模型和思考强度，点开后在原位置显示可搜索的模型列表或思考档位。

- Dialogs now keep a fixed size by default, so switching tabs, revealing sections or loading results no longer makes them grow; extra content scrolls inside the body. `size` offers four fixed presets (`mini` 360 × 240, `small` 480 × 360, `medium` 640 × 480 as the default, `large` 880 × 640) plus `auto`. `width` and `height` override one dimension, and `height="auto"` keeps a preset's width while the height follows the content, which suits confirmations and short forms. The editors' dialogs were reviewed and given the size that fits their content.

  对话框默认固定大小：切换选项卡、展开区块或加载结果时不再变高，多出的内容在正文内滚动。`size` 提供四档固定尺寸（`mini` 360 × 240、`small` 480 × 360、默认 `medium` 640 × 480、`large` 880 × 640）和 `auto`；`width`、`height` 可单独覆盖一维，`height="auto"` 保留预设宽度、高度随内容，适合确认和短表单。各编辑器的对话框已逐个调整到合适的尺寸。

- Dialogs gain a `max` size that fills the viewport and leaves a 32px margin on every side. Mind maps, whiteboards, flowcharts, data views and text diagrams opened from a document now use it, so their editors take the whole dialog.

  对话框新增 `max` 尺寸：占满视口，四周各留 32px。从文档中打开的思维导图、白板、流程图、多维表格和文本图表改用它，编辑区占满整个弹窗。

- Inline editable text keeps its place when it turns into an input: the preview and the input share one line box.

  行内可编辑文本切换为输入框时不再上下跳动：预览与输入框使用相同的行高。

- A Splitter with `bordered` set to false also drops its page fill, on the root and its panels, so an application shell keeps its own surfaces. Bordered splitters look as before.

  `bordered` 设为 false 的 Splitter 同时去掉根与面板的底色，应用外壳保留自己的外观；带外框的 Splitter 外观不变。

- A pressed toolbar split button now shows its pressed background across the whole button, arrow included.

  工具栏拆分按钮按下时，整个按钮（含下拉箭头）都显示按下背景。

- Keep a candidate's name whole in the composer's candidate list; its description takes the remaining width and truncates.

  输入框候选列表里的候选名称保持完整，说明文字占用剩余宽度并截断。

- Fix recipe rules that never applied because an element class inside an arbitrary variant lost its double underscore: toolbars with a units-per-row limit now wrap at that width, groups in a toolbar's overflow sheet stretch to the sheet, and cells of selectable table rows are centred vertically.

  修复几条从未生效的配方规则（方括号写法里元素类名的双下划线被当成空格）：设置每行单位数的工具栏按该宽度换行，工具栏溢出面板里的分组撑满面板，可选择的表格行里单元格垂直居中。

## 0.1.0

### Patch Changes

- The block drag handle's appearance now ships with the UnoCSS preset instead of a component stylesheet, so its type mark and grip sit on the chip's centre line in every host. Hosts that consume the built `@quirekit/ui` package no longer render the marks three pixels high with a default outline button.

  块拖动手柄的外观改由 UnoCSS 预设提供，不再依赖组件自带的样式表，类型图标与拖动点在所有宿主中都位于手柄的中线上。使用 `@quirekit/ui` 构建产物的宿主不再出现图标偏高三像素、按钮带默认描边的问题。

- Refresh the document chat workspace in Classic and Markdown editors. Suggested tasks lead into an editable draft, and queued requests share the composer with model controls. Change reviews distinguish old and new text and let readers inspect accompanying formatting. Desktop text bubbles keep their copy action alongside the message, and the jump-to-latest button appears only when there is content below.

  更新 Classic 和 Markdown 编辑器的文档对话面板。任务建议可直接填入草稿，待发送请求和模型控件共用输入区。审阅卡区分修改前后的文字，附带的格式明细可展开查看。桌面端文字气泡的复制操作移到消息旁，只有下方还有内容时才显示回到最新按钮。

- Hide the horizontal scrollbar beneath image preview thumbnails while keeping the strip scrollable.

  图片预览的缩略图栏隐藏横向滚动条，仍可左右滚动浏览。

- `QuireMenuGroup` titles accept `leading` and `trailing` slots, so a group can show its own mark before the title and a short status such as "Signed in" after it. The title truncates before the status does, and keyboard navigation and the accessible name still use `label` only.

  `QuireMenuGroup` 的分组标题新增 `leading` 和 `trailing` 插槽，可以在标题前放这一组的标记、在标题后放“已登录”这类简短状态。标题过长时先省略标题，状态完整显示；键盘导航和可访问名称仍只用 `label`。

- Icon preset galleries now give every tile a subtle resting background, so the presets read as targets before the pointer reaches them. The list gallery's "Remove list formatting" action uses the soft button style instead of looking like plain text.

  图标式预设图库的每个格子默认带浅色底，不再只在悬停时出现。列表图库底部的“移除列表格式”改用浅色按钮样式，不再像一段普通文字。

- Center toasts created with the `top` and `bottom` placements. Their viewport was pinned to the start edge instead of the middle of the window.

  `top` 和 `bottom` 位置的 Toast 现在水平居中。此前它们的视口贴在起始一侧，没有居中。

- Add `QuireEditBar`, a mobile edit bar whose panels take the keyboard's place, drawn with the same Toolbar controls as the desktop toolbar at a compact touch size; panel controls flow across groups and fill every full line.

  新增移动端编辑栏 `QuireEditBar`，点开的面板占用键盘的位置；面板沿用桌面工具栏的控件外观，按桌面比例放大到 40px，控件跨分组连续排布并排满每行。

- Add a Markdown icon and redraw the mind map icon as a root with branching topics; Splitter can drop its frame and radius with `bordered: false` when it lays out an application shell.

  新增 Markdown 图标，思维导图图标改为根节点向外分支的样式；分栏组件可用 `bordered: false` 去掉外框与圆角，用来铺满应用外壳。

- The task panel and the action directory get their layout from the style preset instead of component stylesheets, so hosts that use the built package lay them out correctly; a test keeps components under `@quirekit/ui/vue` free of `<style>` blocks.

  任务面板与操作目录的布局改由样式预设提供，不再写在组件样式里，使用构建产物的宿主也能正确排版；新增测试，保证 `@quirekit/ui/vue` 下的组件不带 `<style>` 块。

- Toolbar hover and press backgrounds now apply only to devices with a hovering pointer, so a tapped button on a phone no longer keeps a grey background; toolbar buttons also drop the system tap highlight, text selection and double-tap zoom.

  工具栏的悬停与按下底色只在有鼠标悬停的设备上生效，手机上点过的按钮不再残留灰底；工具栏按钮同时去掉系统点按高亮、文字选择与双击缩放。

## 0.0.3

### Patch Changes

- Make Prose and Typography element defaults cheap to match in Safari and other system WebKit hosts. Their scoped selectors now start with a plain tag or `data-qk-prose` role, and the rules live in a `qk-elements` layer nested inside `qk-recipes`, so every recipe and utility still overrides them. A full-page style recalculation on a 2,000-element page drops from about 600 ms to 60 ms; scope roots, limits and computed styles are unchanged.

  降低 Prose 与 Typography 元素默认样式在 Safari 等系统 WebKit 环境中的匹配开销。作用域内的选择器改为直接以标签或 `data-qk-prose` 角色开头，规则放入 `qk-recipes` 内的 `qk-elements` 子层，组件配方和工具类仍可覆盖。约 2000 个元素的页面整页样式重算由约 600ms 降到 60ms；作用域的起止范围与计算样式不变。

## 0.0.2

### Patch Changes

- Comment card buttons explain themselves with tooltips, and `QuireCommentAction` provides the same button for host actions.

  评论卡片上的按钮现在用 Tooltip 说明用途，`QuireCommentAction` 为应用自己的按钮提供相同的样式和提示。

- Coordinate rounded Segmented tracks with the selection radius and track inset, so custom themes with large group radii retain a consistent nested contour. Keep the optional square shape.

  圆角 Segmented 的外轨道半径与选中块、轨道内缩距离配对，使分组圆角较大的自定义主题仍保持协调的嵌套轮廓，保留可选直角外形。

- MD Editor adds keyboard shortcuts for inline formats, headings, lists and the code block, shows each shortcut in the toolbar tooltips, and opens a shortcut reference with Mod-/ or the toolbar's keyboard button. Toolbar entries and Tooltip content accept a `shortcut` to display.

  MD 编辑器为行内格式、标题、列表和代码块加上快捷键，工具栏提示显示对应按键，按 Mod-/ 或点工具栏的键盘按钮可打开快捷键一览。工具栏条目与 Tooltip 内容新增 `shortcut` 用于显示按键。

- Add a pill shape to Segmented that gives the track, selection indicator and hover surfaces complete semicircular ends. Keep the existing rounded-rectangle default and optional square appearance.

  新增 Segmented 胶囊外形，使轨道、选中块与悬浮区域的两端均呈完整半圆，保留现有圆角矩形默认值与可选直角外观。

- Add a plain Accordion variant that groups items with spacing instead of an outer frame and separators, while preserving keyboard navigation and the existing outlined default.

  新增 Accordion 无框外观，以间距代替外框和条目分隔线，保留键盘导航与现有默认描边外观。保留共享的键盘焦点反馈。

- The precompiled `quirekit.css` now includes the layout utilities used by MD Editor, so hosts without UnoCSS get correct dialogs and no longer see the browser's native file control when inserting an image.

  预编译的 `quirekit.css` 现在包含 MD Editor 用到的布局工具类，未接入 UnoCSS 的应用对话框布局正确，插入图片时也不再出现浏览器原生的文件选择控件。

- `==highlight==` defaults to highlighter yellow in every theme, softened in the dark scheme, instead of a tint of the theme's primary color; `--qk-prose-mark-background` still overrides it.

  `==高亮==` 默认改为荧光黄，不再取主题主色的浅色，深色方案自动降低浓度；仍可通过 `--qk-prose-mark-background` 覆盖。

- Key the scoped Prose and typography rules to their tags and roles, so browsers skip them for unrelated elements and scrolling long Markdown documents drops fewer frames. Rendering and specificity stay the same.

  把 Prose 与排版的 `@scope` 规则按标签和角色归类，浏览器不再对无关元素逐条匹配，长 Markdown 文档滚动时掉帧更少；显示效果和选择器优先级不变。

- Select items accept a `shortcut` shown beside the label, and MD Editor's text style menu lists the heading shortcuts.

  Select 选项新增 `shortcut`，显示在名称旁；MD 编辑器的文字样式菜单列出各级标题的快捷键。

- Add an opt-in square shape to Segmented so its track, selection indicator and hover surfaces share straight corners, while preserving the themed rounded default and existing interaction behavior.

  新增 Segmented 可选直角外形，使轨道、选中块与悬浮区域统一使用直角，保留现有主题圆角默认值和交互行为。

- The caret at the start of a table cell in the document view now stays inside that cell instead of drawing a full-height line on the border with the previous cell, including while composing. Highlight blocks now use the full width: the icon sits at the start of the first row and later rows and paragraphs begin at the block's left edge, and an empty highlight block keeps one row of height.

  文档视图中表格单元格开头的光标不再画成上一格边框上的整行竖线，组字时也一样，光标停在本单元格内。高亮块改为全宽排版：图标只占第一行开头，后续行与段落从块的左边缘开始；空高亮块保留一行高度。
