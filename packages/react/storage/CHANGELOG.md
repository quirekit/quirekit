# @quirekit/storage-react

## 0.5.4

## 0.5.3

## 0.5.2

## 0.5.1

## 0.5.0

### Patch Changes

- Storage pickers in Vue and React can now show preferred file locations by name before asking for connection details. Set `preferredLocations` to list common providers first and keep the other configured providers under More options. The QuireCollapsible control exposes its expanded state and works with Enter and Space. Use `quickLocations` to reuse a location that needs no setup and keep its notice visible next to the files.

  Vue 与 React 的文件选择器可以先按名称展示常用位置，选中后再填写连接信息。通过 `preferredLocations` 指定优先显示的服务，其余已配置的服务可在「更多方式」中找到。「更多方式」使用 QuireCollapsible 显示展开状态，支持用回车键和空格键切换。通过 `quickLocations` 可直接进入无需配置的位置，复用已保存的连接，并在文件旁显示提示。

- Vue and React now share Classic ribbon groups, ruler sizing and color actions. The React Word preset uses the same highlighter palette and repeat action as Vue. React editor surfaces and shared UI controls use the distributed layout styles. Load the Editor UI stylesheet after the base UI stylesheet.

  Vue 与 React 共用 Classic 功能区分组、标尺尺寸和颜色操作。React 的 Word 预设采用与 Vue 相同的荧光笔色板和重复应用行为。React 编辑器和公共控件复用随包发布的布局样式。请在基础 UI 样式之后加载 Editor UI 样式。

- When a file changes elsewhere, the Vue and React dialogs offer to keep both versions. Expand More options to see the original file details and confirm before overwriting it or discarding your edits.

  原文件更新后，Vue 和 React 对话框优先提供「保留两份」。展开「其他选项」可查看原文件信息，覆盖原文件或放弃当前修改前需要确认。

- Add native React workspaces for rich text, Markdown, diagrams, whiteboards and data views, with shared editor controls, chat, storage and math integrations. Reuse toolbar projections, field conversions and session contracts across frameworks. Block table commands now bind to the current document after a history boundary, including when a trailing paragraph is appended.

  新增富文本、Markdown、图形、白板和多维表格的原生 React 工作区，以及共享编辑器控件、对话、存储和公式组件。Vue 与 React 共用工具栏状态、字段转换和会话契约。块表格在划分撤销记录后使用最新文档执行命令，修复自动补齐末尾段落时首次插行失败的问题。

- The Vue and React file pickers now fit the location chooser to its contents. Supply `locationDetails` by provider ID to show logos on the chooser, connection form and saved locations, and to group preferred locations by cloud or device.

  Vue 和 React 文件选择器的选位界面现在随内容调整高度。可通过 `locationDetails` 按服务 ID 提供图标，在选择位置、连接表单和已添加的位置中识别服务，并将常用位置按网盘和设备分组。

- Storage dialogs now share connections, folder navigation, save targets and conflict details. React can manage multiple providers or keep the single-connection picker. Long folder paths remain usable on narrow screens.

  存储对话框共用连接管理、文件夹浏览、保存目标和冲突详情。React 支持多种存储连接，也可继续使用单连接选择器。窄屏下的长路径不再挤压文件列表。
