# @quirekit/flowchart-x6

## 0.5.4

## 0.5.3

## 0.5.2

## 0.5.1

## 0.5.0

### Patch Changes

- Keep the shape library's expanded groups when searching, show diagram search and the minimap together without covering results, and let keyboard users activate the selected result even when using an input method. Palette drags now accept both native and framework pointer events without a separate listener per shape.

  流程图搜索后保留图形库原有的分组展开状态，查找面板和缩略图可同时显示且不会遮住结果。键盘可单独定位选定结果，输入法确认候选词时也不会触发定位。图形拖放可直接接收原生事件和框架事件，无需逐个按钮另绑监听器。

- Connectors now meet circles, ellipses, delay, display and database shapes on their outline; before, some of them ended inside the shape. Dragging a connector onto another shape and releasing it anywhere inside now connects to that shape instead of adding a new shape on top of it.

  连线现在会停在圆、椭圆、延迟、显示和数据库图形的轮廓上，此前部分连线会伸进图形内部。把连线拖到另一个图形上，在图形内任意位置松手都会连到它，不再在上面叠出一个新图形。

## 0.4.0

## 0.3.3

## 0.3.2

## 0.3.1

## 0.3.0

## 0.2.1

## 0.2.0

## 0.1.0

### Patch Changes

- Tidy the flowchart canvas and catalogs: the rotate handle moves off the connector path, shapes added by click take the nearest free slot, fitting the canvas lands on a whole 5% zoom step, the sample's loop-back connector no longer wraps around, flowchart symbols lead the shape library with rarer groups folded, and business templates lead the gallery.

  整理流程图画布与目录：旋转手柄移出连线路径；点击添加的图形放到最近的空位；适应画布取整到 5% 的缩放；示例的回路连线不再绕圈；图形库以流程图符号开头、少用分组默认收起；模板库以业务流程开头。

- Make the flowchart editor direct: text and shape settings apply as you change them, new shapes open their text for typing, Enter or Escape finishes text editing, the context, arrange and connector menus show only what applies, the toolbar drops split color buttons and the drawing-style menu (now under File), and shortcuts show the viewer's own modifier key. Disabled menu submenus keep their disclosure mark.

  流程图编辑器改为直接编辑：文字与图形设置改动即生效，新建图形直接进入文字输入，Enter 或 Escape 完成文字编辑；右键、排列与连线菜单只显示可用的常用项；工具栏去掉拆分的颜色按钮，绘制风格移入“文件”菜单；快捷键按系统只显示一种修饰键。禁用的子菜单保留展开标记。

- Make the flowchart editor quieter and keep connecting: hosts can hide the title header with `header: false`, the status text and standing hints are gone, the shortcuts button joins the view controls, and a connector dragged from a shape onto empty canvas now creates a connected shape of the same kind, undone in one step.

  流程图编辑器去掉多余文字、连线更顺手：宿主可用 `header: false` 隐藏标题栏，去掉状态文字与常驻提示，快捷键按钮并入右下角视图控制；从图形拖出的连线放到空白处会在落点生成同类图形并连上，一步即可撤销。

- Lay out the flowchart toolbar like the other QuireKit editors: history first, a text-labelled insert entry, icon-only settings with split color buttons, and the file menu as the trailing icon. The drawing-style menu marks the current style, which the editor state now reports, and the template gallery shows larger cards with descriptions; double-click a card to use it.

  流程图工具栏与其他 QuireKit 编辑器一致：撤销重做在前，只有“插入”带文字，其余为图标按钮，颜色恢复拆分按钮，文件菜单作为末尾图标。绘制风格菜单标出当前风格（编辑器状态新增该项）；模板库改为大卡片并显示说明，双击卡片直接使用。

- Edit shape text in place instead of in a bordered input box, with the same font, alignment and position as the drawn caption. A selected shape now shows a connect handle on each side, so a connector can be dragged out without deselecting first. Resize, rotate and connect handles also appear for shapes selected by commands or after a text or style change.

  图形文字改为在原位置直接编辑，不再弹出带边框的输入框，字体、对齐和位置与显示一致。选中图形后四边出现连线手柄，无需取消选中即可拉出连线。通过命令选中或修改文字、样式后，缩放、旋转和连线手柄也会立即出现。

## 0.0.3

## 0.0.2
