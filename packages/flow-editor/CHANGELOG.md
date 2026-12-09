# @quirekit/flow-editor

## 0.3.3

## 0.3.2

## 0.3.1

### Patch Changes

- Insert and edit worksheet flowcharts with the shared Flow Editor. Each save publishes a single collaborative change, and XLSX stores an ordinary PNG alongside the source QuireKit reopens for editing.

  工作表支持用共享流程图编辑器插入、修改流程图。每次保存作为一笔协作修改提交，XLSX 同时保存可通用显示的 PNG 和 QuireKit 可重新编辑的图源。

## 0.3.0

## 0.2.1

## 0.2.0

### Patch Changes

- Dialogs gain a `max` size that fills the viewport and leaves a 32px margin on every side. Mind maps, whiteboards, flowcharts, data views and text diagrams opened from a document now use it, so their editors take the whole dialog.

  对话框新增 `max` 尺寸：占满视口，四周各留 32px。从文档中打开的思维导图、白板、流程图、多维表格和文本图表改用它，编辑区占满整个弹窗。

## 0.1.0

### Patch Changes

- Tidy the flowchart canvas and catalogs: the rotate handle moves off the connector path, shapes added by click take the nearest free slot, fitting the canvas lands on a whole 5% zoom step, the sample's loop-back connector no longer wraps around, flowchart symbols lead the shape library with rarer groups folded, and business templates lead the gallery.

  整理流程图画布与目录：旋转手柄移出连线路径；点击添加的图形放到最近的空位；适应画布取整到 5% 的缩放；示例的回路连线不再绕圈；图形库以流程图符号开头、少用分组默认收起；模板库以业务流程开头。

- Make the flowchart editor direct: text and shape settings apply as you change them, new shapes open their text for typing, Enter or Escape finishes text editing, the context, arrange and connector menus show only what applies, the toolbar drops split color buttons and the drawing-style menu (now under File), and shortcuts show the viewer's own modifier key. Disabled menu submenus keep their disclosure mark.

  流程图编辑器改为直接编辑：文字与图形设置改动即生效，新建图形直接进入文字输入，Enter 或 Escape 完成文字编辑；右键、排列与连线菜单只显示可用的常用项；工具栏去掉拆分的颜色按钮，绘制风格移入“文件”菜单；快捷键按系统只显示一种修饰键。禁用的子菜单保留展开标记。

- Let the shape library fold into a narrow strip beside the canvas; the choice is remembered in the browser.

  图形库可以收起成画布旁的窄条，收起状态记在浏览器里。

- Trim the flowchart file menu to six entries: templates (including the blank diagram), the shape library with saving inside it, drawing style, presentation, one export submenu, and page setup.

  流程图文件菜单精简为六项：使用模板（含空白图）、图形库（在窗口内保存）、绘制风格、演示、导出子菜单、页面与打印。

- Open the flowchart file menu from a leading ☰ button, where file, template and export actions are usually found.

  流程图的文件菜单改为工具栏最左侧的 ☰ 按钮，与常见的文件、模板与导出入口位置一致。

- "New blank diagram" uses a plain file icon instead of a file with a plus.

  “新建空白图”改用纯文件图标，不再在文件图标上叠加号。

- Make the flowchart editor quieter and keep connecting: hosts can hide the title header with `header: false`, the status text and standing hints are gone, the shortcuts button joins the view controls, and a connector dragged from a shape onto empty canvas now creates a connected shape of the same kind, undone in one step.

  流程图编辑器去掉多余文字、连线更顺手：宿主可用 `header: false` 隐藏标题栏，去掉状态文字与常驻提示，快捷键按钮并入右下角视图控制；从图形拖出的连线放到空白处会在落点生成同类图形并连上，一步即可撤销。

- Lay out the flowchart toolbar like the other QuireKit editors: history first, a text-labelled insert entry, icon-only settings with split color buttons, and the file menu as the trailing icon. The drawing-style menu marks the current style, which the editor state now reports, and the template gallery shows larger cards with descriptions; double-click a card to use it.

  流程图工具栏与其他 QuireKit 编辑器一致：撤销重做在前，只有“插入”带文字，其余为图标按钮，颜色恢复拆分按钮，文件菜单作为末尾图标。绘制风格菜单标出当前风格（编辑器状态新增该项）；模板库改为大卡片并显示说明，双击卡片直接使用。

- The mind map toolbar now opens templates, import, export and print from a leading ☰ file menu, keeps text only on "Add child", and shows the other tools as icons. New child and sibling topics open in text editing right away, the header can be hidden with `header: false`, and shortcuts show platform keys through the shared `formatQuireKitShortcut`.

  思维导图工具栏把模板、导入、导出和打印收进最左侧的 ☰ 文件菜单，只有“子主题”保留文字，其余按钮改为图标。新建子主题和同级主题后直接进入文字编辑；可用 `header: false` 隐藏标题栏；快捷键经共用的 `formatQuireKitShortcut` 按平台显示。

## 0.0.3

## 0.0.2
