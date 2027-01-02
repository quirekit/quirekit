# @quirekit/inkwash-react

## 0.5.4

## 0.5.3

## 0.5.2

## 0.5.1

## 0.5.0

### Patch Changes

- Vue and React now share Classic ribbon groups, ruler sizing and color actions. The React Word preset uses the same highlighter palette and repeat action as Vue. React editor surfaces and shared UI controls use the distributed layout styles. Load the Editor UI stylesheet after the base UI stylesheet.

  Vue 与 React 共用 Classic 功能区分组、标尺尺寸和颜色操作。React 的 Word 预设采用与 Vue 相同的荧光笔色板和重复应用行为。React 编辑器和公共控件复用随包发布的布局样式。请在基础 UI 样式之后加载 Editor UI 样式。

- InkWash renders its themed canvas directly in the host, matching Vue. Changing a CSS class preserves the camera, and switching scenes replaces the released WebGL canvas.

  水墨组件与 Vue 一样直接在宿主内渲染画布。调整样式类会保留镜头位置，切换场景时会替换已释放的 WebGL 画布。

- Add native React workspaces for rich text, Markdown, diagrams, whiteboards and data views, with shared editor controls, chat, storage and math integrations. Reuse toolbar projections, field conversions and session contracts across frameworks. Block table commands now bind to the current document after a history boundary, including when a trailing paragraph is appended.

  新增富文本、Markdown、图形、白板和多维表格的原生 React 工作区，以及共享编辑器控件、对话、存储和公式组件。Vue 与 React 共用工具栏状态、字段转换和会话契约。块表格在划分撤销记录后使用最新文档执行命令，修复自动补齐末尾段落时首次插行失败的问题。

- Vue and React now share the ink scene host and an optional styles.css entry. Transparent canvases pick up the paper behind them and both adapters follow the same theme, motion and frame lifecycle.

  Vue 和 React 共用水墨画布的挂载逻辑和可选的 styles.css 入口。透明画布会读取背后的纸色，两端按相同规则响应主题、动态偏好和首帧状态。
