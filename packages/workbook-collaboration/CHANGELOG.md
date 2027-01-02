# @quirekit/workbook-collaboration

## 0.5.4

### Patch Changes

- Share the current writer’s comment identity and moderation permission with editors after synchronization so they can show the correct edit and delete actions. The service checks permissions again on submission.

  同步完成后，协作服务向当前可编辑成员返回本人的评论身份和管理权限，供编辑器展示相应的编辑与删除操作。提交时服务端会再次检查权限。

- The spreadsheet session can mark cells whose content comes from somewhere else. `setReferences` takes a list of `{ id, cell, label, stale }`, marks those cells in the corner, and keeps the marks on their cells when rows or columns are inserted, deleted, moved or sorted. `subscribeReference` reports the marked cell the user is on and its position on screen. `openOutput("pdf")` opens the editor's own export window, and `sharePosition(false)` hides this user's selection from others.

  Collaboration rooms reconnect by themselves after the connection drops, and everyone's selection is restored, including one made while offline. Set `reconnect: false` to handle it in the host. While disconnected, the status bar shows a button that reconnects at once. `columnMenu` can leave out the menu button in column headings on phones or everywhere.

  表格会话可以标记“内容来自别处”的单元格：`setReferences` 接收 `{ id, cell, label, stale }` 列表，在格子一角显示标记，插入、删除、移动行列或排序后标记仍跟着原来的格子；`subscribeReference` 通知用户当前停在哪个有标记的格子，以及它在屏幕上的位置。`openOutput("pdf")` 打开编辑器自己的导出窗口，`sharePosition(false)` 不让其他人看到自己的选框。

  协作断线后会自动重连，并恢复所有人的选框，包括断线期间新选的位置；宿主要自己处理时传 `reconnect: false`。断线期间状态栏显示一个按钮，点击可以立即重连。新增 `columnMenu`，可以只在手机上或全部去掉表头里的菜单按钮。

## 0.5.3

## 0.5.2

## 0.5.1

## 0.5.0

### Patch Changes

- Add native React workspaces for rich text, Markdown, diagrams, whiteboards and data views, with shared editor controls, chat, storage and math integrations. Reuse toolbar projections, field conversions and session contracts across frameworks. Block table commands now bind to the current document after a history boundary, including when a trailing paragraph is appended.

  新增富文本、Markdown、图形、白板和多维表格的原生 React 工作区，以及共享编辑器控件、对话、存储和公式组件。Vue 与 React 共用工具栏状态、字段转换和会话契约。块表格在划分撤销记录后使用最新文档执行命令，修复自动补齐末尾段落时首次插行失败的问题。

## 0.4.0

### Patch Changes

- Undo and redo requested while an edit is pending now follow that edit. A rejected, cancelled or unchanged input, or a fill that returns to its original values and formatting, leaves earlier work intact. Local and shared workbooks also accept an optional revision for undo and redo so a delayed shortcut cannot reverse a newer host edit.

  编辑尚未完成时按下撤销或重做，操作会跟随这笔编辑。输入被拒绝、被取消、内容未变，或切换填充方式后恢复原值和格式时，先前的修改会保留。本地和协作工作簿的撤销与重做支持指定版本，避免延迟的快捷键撤销宿主刚提交的内容。

- Shared workbooks keep cell and formula bar drafts when confirmation fails. If the connection drops after a write, compatible hosts can confirm the saved operation without repeating it. This also covers cross-sheet cuts, undo and redo.

  共享工作簿确认写入失败时，保留格内和公式栏的草稿。写入后断线时，支持回执查询的宿主可核对保存结果，避免重复执行跨表剪切、撤销和重做等操作。

- If a shared workbook saves an edit but local calculation or synchronization fails, the editor retries the read and keeps the confirmation until the changes are visible. Reconnect from the notice without repeating the edit, then undo or redo as usual. Close and remove icons are visible again in notices, comments, charts, dashboards, sorting, filters and data merges.

  共享工作簿已保存修改，但本地计算或同步中断时，编辑器会重试读取并保留保存结果。可直接从提示重连，无需重复操作，同步后可继续撤销和重做。修复了提示、评论、图表、看板、排序、筛选和数据合并中的关闭或移除图标缺失。

- Hosts can declare file and synchronization limits for workbook sharing. The editor checks the current revision locally before sending it, allows cancellation during the check, and keeps local edits and history when the workbook is too large.

  宿主可以声明分享工作簿的文件和同步数据上限。编辑器在发送前先在本地检查当前版本，检查期间可以取消。工作簿超限时仍可继续本地编辑和撤销。

## 0.3.3

## 0.3.2

## 0.3.1

### Patch Changes

- Allow saved workbook merges to refresh with their sources. Review the affected output, keep source changes and generated cells in one undo step, and retain the setting when reopening XLSX files.

  支持工作簿内保存的合并结果随来源更新。可以审核受影响的结果范围，一次撤销恢复源数据和汇总，重开 XLSX 后继续使用自动更新。

- Protect and unprotect an entire shared worksheet from its tab menu. Whole-worksheet protection follows the worksheet across row and column edits, including undo and redo. The command uses the room's existing protection grants and logs.

  从工作表标签菜单保护或解除整张共享工作表。整表保护随工作表保留，持续覆盖增删行列和撤销重做后的所有位置。操作沿用房间的区域保护权限和日志。

## 0.3.0

### Patch Changes

- Add cell comments with replies, resolution and author permissions. Keep comments with their cells through structural edits, room history, and XLSX saves. Comment writes from the workbook assistant require approval.

  新增可回复和解决的单元格评论，并按作者及房间权限管理。评论随单元格结构调整、协作记录和 XLSX 保存同步保留。表格助手发表或修改评论需要审核。

- Pick a range from a local XLSX to create a workbook link. Refresh or change the source from another selected file, with shared recalculation, undo, and native XLSX export.

  从本地 XLSX 框选区域创建跨工作簿引用。可重新选择来源文件以更新或更换引用，并在协作、撤销及原生 XLSX 导出时保留引用和计算结果。

- Apply, clear and reapply filters on native Excel tables from the workbench or assistant. Table filters keep independent row visibility, recalculate subtotals and persist through room replay, undo and XLSX reopen.

  支持在工作台或 AI 助手中应用、清除和重新应用原生 Excel 表格筛选。各表独立记录筛选隐藏行并重算分类汇总，支持协作同步、撤销及 XLSX 重开。

- Add a column menu button, clearer type and filter icons, and a compact filter and date layout. Tab through dropdown option inputs in order. Choose a checkbox state in an empty cell without filling the column. Save and reapply independent structured table and table filter sort criteria through the workbench or AI.

  在活动列增加菜单按钮，完善列类型和筛选图标，收紧筛选和日期浮层的间距。下拉选项可按输入顺序使用 Tab。复选框列的空格可以逐格选择状态。结构化表及其筛选区域可分别保存排序条件，并在工作台或通过 AI 重新应用。

- Add a workbook journal that records calculated, authorized revisions before publication, with deterministic replica installs and conditional history. Supply a workbook room SDK, WebSocket gateway and fenced SQLite persistence adapter.

  新增工作簿的持久修订日志、精确回放与条件撤销，并提供工作簿房间 SDK、WebSocket 网关及带所有者校验的 SQLite 存储。

- PivotTable measures can show percentages of row, column, grand or parent totals and calculate an index. The workbench and assistant keep the display setting, numeric results, and native spreadsheet errors together in the same reviewable edit and XLSX round trip.

  数据透视表支持行、列、总计和父级占比及指数。工作台和助手通过同一次可审阅的工作簿编辑保存设置、数值和原生错误，支持撤销与 XLSX 往返。

- Finalize an immutable version of a shared workbook and invite members to confirm it. Browse previous finalized versions, download their workbook contents, and restore a version together with its confirmation record.

  共享工作簿可标记定稿并邀请成员确认指定版本。支持浏览历史定稿、下载对应工作簿，以及恢复内容及其确认记录。

- Protect shared workbook selections with server-enforced write permissions. Owners can set and remove protection, and protected regions follow structural edits and their author history.

  共享工作簿支持选区写保护。所有者可从协作页或右键管理保护，服务端按当前权限校验手工操作和 AI 写入，保护范围随行列插删及撤销更新。

- Add named history, isolated XLSX previews and exports, and owner-only recovery of shared workbook versions. Restoring a version creates a new synchronized revision and preserves the previous version.

  共享工作簿新增历史版本的命名、独立 XLSX 预览和下载。所有者可将历史版本恢复为新的同步修订，恢复前的版本仍可查阅。

- Create native Excel tables from a range, then rename or resize supported tables while keeping associated formulas in sync. The workbook editor and assistant share reviewable edits, undo, room replay, and native XLSX export.

  支持从选区创建原生 Excel 表格，重命名或调整支持的表格范围，并同步更新相关公式。工作台和助手共用可审阅的编辑、撤销、房间重放和 XLSX 原生导出。

- Group and collapse worksheet rows and columns, with nested display levels, independent row visibility, history, collaboration and native XLSX outlines. The data ribbon, heading menus and AI tools use the same workbook commands.

  支持行列分组、嵌套折叠和分级显示，保留独立的行列隐藏状态，并接通撤销、协作和原生 XLSX 大纲。数据功能区、行列标题菜单和 AI 使用同一套工作簿命令。

- Switch a shared workbook between automatic and manual calculation. Manual calculation retains prior formula values during input edits and evaluates newly written formulas once. Pending values, the calculation mode and the results of switching back to automatic persist through collaboration, undo and XLSX.

  支持在工作簿中切换自动与手动计算。手动模式下保留已有公式结果，并对新增公式求值一次。待重算状态、计算模式和切回自动时的计算结果随协作、撤销和 XLSX 保存。

- Support authored web, email, and worksheet links from the workbook editor and SDK. Keep link targets independent of the original cell values, preserve links through typed clipboard transfers and collaboration, and import and export native XLSX hyperlinks.

  支持在工作台和 SDK 中编辑网页、邮件及工作簿内部链接。链接目标可独立于格值调整，随工作簿剪贴板及共编同步，并按原生格式导入和导出 XLSX。

- Support local PNG and JPEG cell values and sparse image columns. Share media through workbook history and collaboration, reuse image references in the workbook SDK, and save supported pictures as native XLSX values. Preserve changes to styled characters when saving an existing XLSX.

  支持 PNG、JPEG 格内图片值和稀疏图片列。图片媒体可随工作簿历史及共编同步，工作簿 SDK 可复用已有资源，支持的图片写入原生 XLSX。保存已有 XLSX 时保留局部字符样式修改。

- Insert Boolean checkboxes in selected cells or configure them from a column's starting row, with undo, XLSX round-tripping, collaboration, and AI review.

  支持在选区插入布尔复选框，或从列标右键指定复选框的开始行，并接入撤销、XLSX 保存重开、协作及 AI 审阅。

- Add workbook and worksheet defined names for absolute ranges and constants. Names can be located, used in formulas, edited in one transaction, shared, and preserved in native XLSX files.

  新增工作簿和工作表的绝对区域名称与常量名称，支持定位、公式引用、事务编辑、协作及原生 XLSX 保存。

- Replace a dragged fill with example-based or reviewed model results. Preserve original destination content and keep the final result in a single undo action in local and shared workbooks.

  拖动填充后可按样例续填，或保留审阅后的模型结果。保留原有目标内容，本地和协作工作簿中的最终结果可一次撤销。

- Calculate dynamic array formulas as a single authored cell with derived results. Publish the same array and dependent values through the grid, collaboration, history and native XLSX. AI can inspect derived values in a private draft and review the affected ranges before publishing.

  支持在单个源单元格输入动态数组公式，让网格、协作、撤销和 XLSX 共用同一轮数组及依赖结果。AI 可读取草稿中的派生值，并在审批前展示受影响的范围。

- Choose a fill mode after dragging the fill handle. Switching modes restores the appropriate original destination values or styles and remains one undoable action in local and shared workbooks.

  拖动填充柄后可切换填充方式。切换时按所选方式恢复目标原有的值或样式，本地和共享工作簿均可一次撤销。

- Insert local PNG and JPEG pictures above worksheet cells, then drag, resize, or delete them. Save supported pictures as native XLSX drawings and review picture edits made by the AI assistant with the same workbook history and permissions.

  支持在工作表上插入本地 PNG 与 JPEG 浮动图片，并拖动、缩放或删除。支持的图片以原生 XLSX 绘图保存。助手修改图片可按工作簿权限审阅，也可撤销和重做。

- Insert worksheet shapes and multiline text boxes, then edit, move, resize, or delete them. Supported drawings save as native XLSX and export as vectors in PDF. The assistant uses the same workbook commands, approvals, and undo history.

  支持插入工作表形状和多行文本框，并编辑、移动、缩放或删除。支持的绘图以原生 XLSX 保存，并以向量输出到 PDF。助手与手工操作共用工作簿命令、审阅和撤销记录。

- Configure workbook iteration, its round limit, and convergence threshold through the native formula engine. The formula ribbon and assistant share a reversible workbook command. Collaboration synchronizes the settings, and XLSX saves them with the calculated formula caches.

  通过原生公式引擎设置迭代计算、最大次数及误差。公式区与 AI 共用可撤销的工作簿命令，协作同步设置，XLSX 保存选项及计算缓存。

- Insert or delete a selected rectangle from the cell context menu or Insert ribbon and shift its lanes. Preserve affected references, styles, rules and discussions through workbook history, collaboration and XLSX round trips.

  从单元格右键菜单或插入功能区局部插删，支持向下、右、上、左移动。受影响的引用、样式、规则和评论随工作簿历史、协作与 XLSX 保存重开恢复。

- Create and refresh worksheet-range PivotTables with ordered fields, report filters, and native XLSX output. The ribbon and central AI tools share undoable commands and collaborative publication.

  新增工作表区域的数据透视表，支持字段排序、报表筛选、刷新和原生 XLSX 保存。功能区与 AI 共用可撤销并支持协作同步的命令。

- Show other participants' live selections across frozen panes and browse confirmed workbook and cell history. The room keeps selection updates separate from durable edits and traces cell history through row and column changes.

  在冻结窗格中显示其他成员的实时选区，并按工作簿或单元格查看已确认的修订记录。选区更新与正式编辑分开传输，单元格历史随行列变化追溯原位置。

- Recalculate the entire workbook or a single worksheet from the formula ribbon, the keyboard, or the assistant. The same calculated results are used for approval, undo, collaboration, and reopening a saved XLSX file.

  可从公式区、快捷键和 AI 重新计算整本工作簿或当前工作表。审批、撤销、协作和重新打开 XLSX 使用同一轮公式计算结果。

- Stage multi-step workbook tasks on the room authority. The editing client can read private recalculated results between steps. The approved checkpoint publishes once and can be undone by its author.

  协作房间支持多步工作簿任务。发起者可在草稿内读取重算结果，房间只发布已批准的确切差异，原作者可一次撤销。

- Add editable row heights, column widths, and manual visibility with workbook history, XLSX round-tripping, collaboration, and AI review.

  支持设置行高与列宽、手工隐藏与恢复，并接入工作簿撤销、XLSX 保存重开、协作及 AI 审阅。

- Workbook-wide commands have an explicit `"workbook"` target in the toolbar, native edit API, collaboration, and AI. Iteration settings can be reviewed and applied without an active cell address.

  工具栏、工作簿 API、协作与 AI 使用显式 `"workbook"` 目标执行整簿命令。没有活动单元格时也可审阅并应用迭代设置。

- Let hosts share a SQLite connection for room creation, distinguish authorization withdrawal from reconnectable socket failures, and detach readers before disposing a revoked replica. Allow direct literal input to request a server-checked rebase while reviewed edits keep their captured revision.

  宿主可将房间和授权元数据写入同一 SQLite 事务。读取权限撤回时先卸下工作台视图，再关闭副本。直接录入允许由服务端检查非重叠范围，经过审阅的改动按原修订提交。

- Publish a submit-only form from worksheet headings. Submitted answers append typed values through the shared workbook history, with revocable links, collaborative undo, and native XLSX export.

  从工作表表头生成可填写链接，在协作工作簿中追加带类型的答案。支持暂停收集、更换链接、撤销重做和原生 XLSX 导出。

- Publish read-only queries from a shared worksheet range. Owners choose required conditions and visible result fields, then issue a link and access code. Queries use the latest confirmed workbook display values.

  支持从共享工作表选区发布只读查询。所有者指定必填条件和结果字段，生成查询链接和访问码。查询读取工作簿最新确认修订的显示值。

- Use Excel row formulas in advanced filter criteria. Preview, apply, reapply and copy matches through the same workbook calculation. The workbench and assistant use the same review and undo behavior.

  高级筛选支持按 Excel 规则逐行试算公式条件。预览、应用、重新应用和复制共用工作簿计算，工作台与助手沿用同一审阅和撤销流程。

- Sort column records from left to right by one or more worksheet rows. The Data dialog and AI share the same command, with color keys, relative formulas, preserved hidden columns, undo, collaboration, and XLSX round trips.

  普通区域可按一个或多个工作表行从左到右排序。数据对话框和 AI 共用工作簿命令，支持颜色、相对公式、隐列原位保留、撤销、协作和 XLSX 保存重开。

- Save ordinary worksheet and AutoFilter sort criteria in XLSX files. Reopen, edit or reapply the saved criteria through the workbench or AI using the same undoable workbook commands. Shared workbooks synchronize criteria along with record changes.

  在 XLSX 中保存普通工作表和筛选区域的排序条件。重开后可在工作台修改或重新应用，AI 使用同一组可撤销的工作簿命令。协作会话同步排序条件和记录的变化。
