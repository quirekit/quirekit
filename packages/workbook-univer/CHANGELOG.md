# @quirekit/workbook-univer

## 0.5.4

### Patch Changes

- Correct desktop Excel compatibility for financial and statistical calculations, complex numbers, currency and text. LINEST now returns all coefficients, and spilled errors stay distinct from text. Existing extension functions remain available.

  修正与桌面 Excel 有差异的财务、统计、复数、货币及文本计算。LINEST 现在会返回全部系数，数组溢出时能区分错误值与同名文本。原有扩展函数继续可用。

- Reduce rounding differences in forecast intervals, Student’s t probabilities and gamma values for half-integers.

  减少预测区间、学生 t 分布概率和半整数伽马函数的舍入差异。

## 0.5.3

## 0.5.2

## 0.5.1

## 0.5.0

### Patch Changes

- Use the same Word field forms, paste diagnostics, JSON resources, review labels and PDF comparison in Vue and React. React projects can install these editors without Vue. Vue consumers of the UI entry should provide Vue and Ark UI Vue.

  Vue 和 React 共用 Word 域表单、粘贴诊断、JSON 资源处理、审阅标签和 PDF 对比。React 项目可独立安装编辑器。使用 Vue 组件入口时请提供 Vue 和 Ark UI Vue。

- React spreadsheets can open a workbook assistant, review selected ranges and use the same formula tools and column rules as Vue. Opening a panel no longer lets the grid take keyboard focus from its controls during resizing.

  React 电子表格可打开工作簿助手、核对选区，并与 Vue 共用公式工具和列规则。打开侧栏引起网格尺寸变化时，键盘焦点会留在当前控件。

## 0.4.0

### Patch Changes

- Large local workbooks now show progress while preparing the grid. You can cancel after calculation and keep the previous workbook, its unsaved edits and undo history. The browser only installs completed grid data from one revision.

  打开本地大表时，网格准备阶段会显示进度。计算结束后仍可取消打开，保留原工作簿、未保存的修改和撤销历史。浏览器只会安装同一修订下准备完整的网格数据。

- The browser can now yield between large batches while preparing the initial calculation for a local workbook. Row-wise formulas are checked across all worksheets before calculation begins. Hosts can opt into scheduled opening without enabling bulk numeric edits.

  本地大表首次计算时，工作台会分批读取输入，让浏览器有机会响应取消操作。按行计算会先核对所有工作表的公式依赖。宿主可以单独启用分批打开，不会因此开放批量数值修改。

- Desktop users can add to or multiply up to one million numbers in a contiguous local range. The editor checks every value and write permission before publishing, supports cancellation, and undoes the entire adjustment in one step.

  桌面端可对本地连续区域中最多一百万个数值统一加上或乘以指定数字。编辑器在提交前核对全部数值和写入权限，执行期间可取消，完成后可一步撤销。

- Eligible large workbooks now calculate cross-sheet dependencies in a local browser worker. You can cancel during recalculation and keep your current file and undo history. Pasting plain text immediately after entering a cell waits for that edit to finish before checking the destination.

  符合条件的本地大表会在浏览器后台计算跨表引用。重算期间可以取消打开，保留当前文件和撤销历史。单格输入后立即粘贴纯文本，会等待这次输入提交后再检查目标区域。

- Desktop users can open large XLSX ledgers with same-row arithmetic and cross-sheet references in a local, cancellable calculation mode. Editing an input recalculates the affected rows, and saved copies include refreshed formula results.

  桌面端可在本地分批重算含同行算术及跨表引用的大型 XLSX 台账。打开时可查看进度和取消，改值后重算涉及的行，保存副本时写入新的公式结果。

- Copying between workbooks that use the 1900 and 1904 date systems now preserves calendar dates and times. If a date cannot be represented, the paste leaves the destination unchanged. Keyboard copy and cut use native browser events for cells, rows and columns. After a colleague inserts a row, pasting an outdated cut asks you to cut again.

  在使用 1900 和 1904 日期系统的工作簿间复制时，表格会保留日期和时间。目标工作簿无法表示日期时，整次粘贴保留原数据。单元格和整行整列的复制、剪切快捷键使用浏览器原生事件。同事插行后，粘贴已失效的剪切内容会提示重新剪切。

- Pending pastes now check the selected cells and workbook revision again after reading the clipboard or decoding an image. Switching sheets, changing the selection or receiving a colleague’s edit can no longer leave a delayed paste writing to the wrong cells. Escape and newer clipboard actions cancel pending requests.

  读取剪贴板或解码图片后，表格会再次核对选区和工作簿修订，避免切表、改选或收到协作修改后，延迟返回的内容误写到单元格。按 Esc 或重新复制、剪切、粘贴可取消尚未提交的请求。

- Cutting cells within a workbook now updates dropdown sources, validation formulas, conditional formatting and internal links that reference the moved cells. Row-specific options stay tied to their own data, and destination cells still enforce their input rules. Undo restores the data and references together.

  在同一工作簿中剪切单元格时，引用被移动区域的下拉选项、校验公式、条件格式和内部链接会同步更新。按行设置的选项仍对应各自的数据，目标格继续校验输入。一次撤销即可恢复数据和引用。

- Save an in-progress cell or formula bar edit with Command+S or Ctrl+S. The editor waits for validation before delivering the XLSX file and skips delivery if the edit is rejected.

  在单元格或公式栏输入时，可直接按 Command+S 或 Ctrl+S 保存。编辑器会等当前输入通过校验后再交付 XLSX 文件，提交失败时不会导出旧值。

- Copying or cutting from a row or column heading stops at the last visible cell with content, preserving gaps within the data. Pasting on a heading writes one copy and leaves later cells intact. A warning tells you when the selection is too large to update the clipboard.

  通过行标或列标复制、剪切时，范围截至最后一个有内容的可见单元格，保留数据间的空格子。粘贴到行标或列标时只写入一份，保留后面的数据。选区过大时会提示系统剪贴板未更新。

- Use `session.shouldConfirmLeave()` to check for unsaved revisions, pending edits and changes still in a cell or the formula bar before navigating away. Switching workbooks preserves pending validation prompts for the user to resolve.

  宿主可在离开页面前调用 `session.shouldConfirmLeave()`，检查未保存的修订、排队中的修改和格内或公式栏草稿。切换工作簿时，尚未处理的校验警告会保留，等待用户决定。

- On phones, switch sheets, edit formulas and open tools from the bottom of the screen. Tap to select a cell, double-tap to edit, drag the handles to select a range, or hold to open its menu. Swipe to scroll and pinch to zoom without changing the workbook or its undo history.

  手机上可在底部切换工作表、编辑公式和展开工具栏。轻点选格，双击编辑，拖动手柄扩选，长按打开菜单。滑动浏览和双指缩放均不会修改工作簿或占用撤销记录。

- In a personally sorted view, drag the fill handle or use the ribbon or keyboard to fill in the order you see. Formula references and write permissions follow the original records. Fill previews show the actual worksheet addresses. Changing the view invalidates a pending fill, and blank cells no longer display text from another record. Workbook integrations can pass explicit row offsets to `fillCells` with `visibleOnly`.

  在个人排序视图中，拖动填充柄、使用工具栏或快捷键都能按显示顺序填充。公式引用和写入权限以原记录为准，预览显示原表地址。切换视图后，待确认的填充会失效。修复了排序后空白格显示其他记录内容的问题。工作簿接口可在 `fillCells` 中搭配 `visibleOnly` 和 `rowOffsets` 指定行序。

- Shared workbooks keep cell and formula bar drafts when confirmation fails. If the connection drops after a write, compatible hosts can confirm the saved operation without repeating it. This also covers cross-sheet cuts, undo and redo.

  共享工作簿确认写入失败时，保留格内和公式栏的草稿。写入后断线时，支持回执查询的宿主可核对保存结果，避免重复执行跨表剪切、撤销和重做等操作。

- The formula bar and save dialog distinguish verified errors from results invalidated by a source edit. An unchanged imported forecast or language formula with a saved #N/A or #NAME? error no longer triggers a recalculation warning. Editing a source still triggers a warning even if the error stays #N/A.

  公式栏和保存窗口现在能区分文件中的原始错误与修改源数据后失效的结果。核对通过的预测和语言公式即使原来是 #N/A 或 #NAME?，也不会误报需要重算。修改源数据后，即使错误码仍是 #N/A，也会提示结果已失效。

- Sheets can open saved TRANSLATE and DETECTLANGUAGE results without contacting a translation service. Formulas that reference them use the original text until the source or language changes. The editor warns you before saving results that need recalculation.

  表格可直接读取文件中 TRANSLATE 和 DETECTLANGUAGE 的保存值，无需调用翻译服务。引用这些结果的公式会使用文件中的文本。当原文或语言参数改变时，受影响的结果会失效，保存前会提示需要重算的单元格。

- Pasting into a rectangular selection now repeats whole copies across the selected rows and columns. Relative formulas follow each destination, and one undo restores the previous cells. If the selection cannot fit whole copies, the editor leaves the data intact and prompts you to adjust the selection. Cut cells move only once.

  把复制的单元格粘贴到矩形选区时，编辑器会重复填满选区。每份公式的相对引用随位置调整，一次撤销即可还原。选区无法容纳完整副本时，编辑器保留原数据并提示调整选区。剪切的单元格只移动一次。

- Use Ctrl+Enter or Command+Enter while editing a cell or the formula bar to fill the visible cells in a selection, including separate areas found with Go To. Relative formula references follow each destination. One undo restores the entire edit. Typing works immediately after navigating with the name box or locating blank cells. Press Space or Alt+Down to open an empty checkbox immediately after navigating to it.

  在格内或公式栏编辑时，按 Ctrl+Enter 或 ⌘+Enter 即可批量填写选中的可见单元格，支持通过定位选出的不连续区域。公式按目标位置调整相对引用，整批可一次撤销。通过名称框跳转或定位空值后可直接键入。跳转至空白复选框后可立即按空格或 Alt+↓ 打开选择器。

- A cell with blocking validation now keeps the draft and selection when you click or drag to another cell, switch sheets, or use an arrow key to leave an invalid entry. You can correct it in place. Additional characters typed in the cell while a shared edit is pending can be confirmed and undone separately.

  启用「拒绝输入」后，点选其他格、拖选区域、切换工作表或按方向键离开时，校验未通过会保留草稿和原选区，可直接修改。等待协作写入时在格内继续键入的内容，也能单独确认和撤销。

- When a blocking validation rule rejects an entry, the cell or formula bar now keeps the draft for correction. Enter and Tab move the selection only after the cell accepts the value. On a phone, you can correct or cancel the input without retyping it.

  单元格输入未通过阻止型校验时，格内和公式栏会保留草稿，方便直接修改。格内按 Enter 或 Tab 会在校验通过后移动选区。手机上也可以继续修改或取消输入。

- Fill down with Ctrl+D or Command+D, use the ribbon, or drag the fill handle to copy into visible cells while preserving filtered, hidden and collapsed rows and columns. Series advance by visible steps and relative formulas follow the actual destination. The fill dialog previews the affected cells. One undo restores the entire fill. Workbook integrations can opt in with `fillCells.visibleOnly`.

  按 Ctrl+D 或 ⌘D、使用工具栏或拖动填充柄时，自动跳过筛选隐藏、手动隐藏和折叠的行列。序列按可见格递增，公式按实际位置调整相对引用。填充设置可预览实际范围，整次填充可一次撤销。使用工作簿接口时，可在 `fillCells` 参数中启用 `visibleOnly`。

- Copy and Format Painter now skip hidden rows and columns. Cut and ordinary paste stop before changing hidden cells. Choose Paste only to visible cells to fill the visible positions. If the browser blocks menu access to the clipboard, a paste prompt keeps your chosen action and destination. The assistant can preview and apply distinct values or formulas to a filtered or sorted selection in display order.

  复制和格式刷会跳过隐藏的行列。剪切和普通粘贴遇到隐藏位置时会停止，可通过「仅粘贴到可见单元格」写入可见位置。浏览器限制菜单读取剪贴板时，可在提示框中手动粘贴，保留原操作和目标。AI 助手能按筛选或排序后的显示顺序，预览并写入各格不同的值或公式。

- Copy cells to other apps as a table of values and paste a single web table into the grid. Manual line breaks stay in their cells, text beginning with an equals sign stays literal, and merged or missing fields cannot silently clear existing values. The formula bar shows one complete line at a time on desktop and mobile.

  复制单元格到其他应用时可保留表格行列和计算结果。粘贴单张网页表格时，格内换行保留在原格，以等号开头的文字保持原文。合并区域占位或缺列可能清空已有数据时会停止粘贴。桌面和手机公式栏每次显示一整行。

- Hiding or showing rows and columns and folding or expanding groups now keep the existing grid in place. Frozen panes, selection, filters, wrapped row heights and subtotals stay in sync through undo, redo and shared edits. AI approvals describe the affected rows and columns in the interface language and list layout changes individually when the whole proposal fits in the preview.

  隐藏或恢复行列、折叠或展开分组时，表格会在原画布上更新。撤销、重做和协同编辑时，冻结区域、选区、筛选、自动行高和分类汇总会同步更新。AI 审批按界面语言显示涉及的行列和操作，能完整列出的纯行列修改会逐项展示。

- Clearing contents and applying cell formats now skip filtered, hidden and collapsed rows and columns. Number format and indent dialogs show how many visible cells will change and stop if the view changes. The assistant can preview and apply these edits to the visible selection, with localized format descriptions and one-step undo.

  清除内容和设置单元格格式会跳过筛选隐藏、手动隐藏及分组折叠的行列。数字格式与缩进弹窗会提示受影响的可见格数，视图变化后会停止应用。AI 助手也能按可见选区预览和执行这些操作，审批时按界面语言展示格式变化，提交后可一次撤销。

- Sheets now displays saved FORECAST.ETS results when the referenced numbers can be checked, including references to other sheets. Changing an input invalidates the old result and warns you before saving. You can download the original local file or undo the edit to restore the saved values.

  表格现在会在引用的数值可核对时显示文件保存的 FORECAST.ETS 系列预测结果，支持跨表引用。修改源数据后，旧预测值会失效，保存前会提示受影响的单元格。可以下载本地原件，也可以撤销修改来恢复原值。

- Workbooks with nested MAP and LAMBDA formulas can be reopened and recalculated after saving. Editing an unrelated header also preserves saved Excel forecast results and their dependents when the same-sheet inputs can be verified as unchanged.

  包含 MAP 嵌套 LAMBDA 公式的工作簿可以在保存后重新打开并继续计算。修改无关表头时，若能确认同表引用的输入未变，导出的 XLSX 会保留原有预测值和相应下游结果。

- Value-only workbooks avoid scanning every cell for formulas when opening, editing, undoing and redoing. The first formula calculates against all previous edits, including values on hidden sheets.

  仅含普通值的工作簿在打开、改值、撤销和重做时无需重新遍历全表查找公式。首次输入公式时，计算会读取此前修改的值，包括隐藏工作表中的数据。

- Large workbooks with row-local formulas can now use parentheses, ROUND with a literal precision, and SUM over a single horizontal range. These formulas can refer to the same row on another worksheet. Edited rows recalculate before the workbook saves its formula results.

  大表分批重算现支持带括号的四则运算、指定位数的 ROUND 四舍五入，以及对单行连续区域使用 SUM 求和。可引用同一工作簿中其他工作表的同行数据。修改后按受影响的行重算，保存时写入最新公式结果。

- Selection summaries keep standard spreadsheet errors in previews, generated sheets and independent XLSX files. AVERAGE reports the original range error. When manual recalculation is pending, Sheets asks you to recalculate before summarizing formulas or their spill results. Selections containing only literal values remain available.

  选区汇总在预览、生成结果表和下载独立 XLSX 时保留标准错误值，AVERAGE 会显示区域内的原始错误。手动计算模式下，汇总公式或溢出结果前会提示先完成待处理的重算。仅含普通数值或文本的选区仍可直接汇总。

## 0.3.3

## 0.3.2

## 0.3.1

### Patch Changes

- Edit fixed-size floating pictures in native XLSX files. Pictures can move with their anchor cells and keep their size as row heights and column widths change. The drawing toolbar and workbook commands can switch between placement modes.

  支持编辑原生 XLSX 中的固定尺寸浮动图片。图片可跟随起点单元格移动，在行高和列宽变化时保持尺寸。绘图工具栏和工作簿命令均可切换定位方式。

- Go to the last used worksheet cell with Ctrl+End or extend the selection there with Ctrl+Shift+End. Both shortcuts and Go To Special include formatted blanks, including in imported XLSX workbooks.

  支持用 Ctrl+End 跳到工作表末格，用 Ctrl+Shift+End 将选区扩展到末格。快捷键和按条件定位都计入只有格式的空白格，并支持导入的 XLSX。

- Paste PNG and JPEG images into worksheets through the keyboard or the cell menu. Choose whether pasted images appear in cells or float above the grid. Both placements use the existing undo, collaboration and XLSX image support.

  支持通过快捷键或单元格右键菜单粘贴 PNG 和 JPEG 图片。可选择粘贴为格内图片或浮动图片，两种位置均沿用现有的撤销、协作和 XLSX 图片支持。

- Add worksheet slicers for ordinary PivotTables. A slicer filters connected reports together, supports undo and collaboration, and travels with its native XLSX selection, placement, and report connections.

  普通数据透视表支持工作表切片器。一个切片器可以联动筛选多张同源报表，支持撤销和协作，并将选择、位置和报表连接保存为原生 XLSX。

- Rotate and proportionally resize a worksheet drawing group with canvas handles, quarter-turn buttons, or an AI edit. The whole group updates in one undoable change and keeps its editable placement and nesting when saved and reopened as XLSX.

  支持通过画布手柄、90° 按钮或 AI 修改，整体旋转和等比缩放工作表绘图组合。变换可一次撤销，保存并重开 XLSX 后保留可编辑的位置及组合层级。

- Extend native tables when entering or pasting consecutive data rows immediately below them. Publish new records, the table range and updated structured references together for manual and reviewed AI edits, with undo and native XLSX export.

  在原生表尾连续录入或粘贴时扩展数据行。人工和 AI 审阅共用工作簿事务，同步更新记录、表范围和结构化引用，支持一次撤销与原生 XLSX 保存。

- Add a workbook option to calculate at displayed precision. The editor and AI use the same reversible edit to round numeric inputs and formula results. XLSX files retain the native setting.

  新增工作簿「计算以显示精度为准」选项。编辑器和 AI 共用可撤销的工作簿命令，按数字格式舍入数值与公式结果。XLSX 保留对应的原生计算设置。

- Set cell indentation from the alignment and context menus. Indentation follows the workbook's Normal font, uses the shared formatting transaction, and stays editable in XLSX. Worksheet exports retain the corresponding text insets.

  从对齐菜单和单元格右键菜单设置缩进。缩进以工作簿的常规字体为基准，沿用统一格式事务，支持 XLSX 保存重开和工作表导出。

- Center text across a selection from the alignment menu. The cells remain independently editable, and XLSX files keep the native alignment, formulas, and addresses. Worksheet images and fixed-layout exports use the same text placement.

  从对齐菜单将文字跨列居中。各单元格可以独立编辑，XLSX 保留原生对齐、公式及地址。工作表图片和固定版式导出沿用跨列文字位置。

- Copy and cut selected floating drawings within the open workbook with keyboard shortcuts and menus. Pasting preserves image resources, live chart data sources and connector relationships. A cut moves its objects in one undoable edit.

  使用快捷键和菜单在当前工作簿内复制、剪切所选浮动对象。粘贴保留图片资源、实时图表来源和连接关系。剪切在粘贴时移动原对象，可以一次撤销。

- Group and ungroup worksheet shapes, connectors and floating pictures from the grid or in an AI edit. A group moves and changes drawing order as one unit, and supported groups remain editable after saving and reopening XLSX.

  可在网格中或通过 AI 修改，将工作表形状、连接线和浮动图片组合或解除组合。组合可以整体移动和调整层级，支持的组合保存为 XLSX 后仍可编辑。

- Change worksheet drawing layers from the contextual toolbar or grid menu. The workbench and AI use the same undoable command, and XLSX preserves the order of shapes, pictures, connectors and charts.

  从绘图工具栏或右键菜单调整工作表对象层级。工作台与 AI 共用可撤销的命令，XLSX 保留形状、图片、连接线和图表的前后顺序。

- Find all selectable drawings on the current worksheet and use Shift-click to refine the selection. Move or delete selected charts, shapes, and pictures in one undoable workbook edit.

  定位当前工作表中可选的绘图对象，用 Shift 点击增减选中项。批量移动或删除选中的图表、形状和图片，一次撤销。

- The worksheet alignment menu adds Fill, Justify, and Distributed alignment. Fill repeats the formatted display within the cell width while retaining editable values and formulas. XLSX preserves native Fill alignment, and worksheet image and fixed-layout exports retain its appearance.

  工作表的对齐菜单新增填充对齐、两端对齐和分散对齐。填充对齐按格宽重复显示格式化结果，并保留可编辑的格值和公式。XLSX 保留原生填充对齐，导出图片及固定版式沿用其外观。

- Draw a handwritten signature from the Insert ribbon, with last-stroke undo and a clear action. Insert it as a transparent, fixed-size worksheet picture that supports collaboration, undo and redo, native XLSX saving, and fixed-layout export.

  从「插入」功能区手写签名，支持撤销末笔和清除。签名作为透明的固定尺寸图片插入工作表，支持协作、撤销重做、原生 XLSX 保存及固定版式导出。

- Create editable XY scatter charts with independent series ranges, numeric axes, and five line and marker styles. Charts update with source data and support undo, AI review, room synchronization, and native XLSX round trips.

  创建可编辑的 XY 散点图，每个系列可指定独立范围，两个数值轴可设置上下界，支持五种连线和标记样式。图表随源数据更新，并支持撤销、AI 审阅、房间同步及原生 XLSX 保存重开。

- Add vertical justify and distributed alignment to worksheets. Both modes preserve the original values and formulas, follow the current row height in the grid and fixed-layout exports, and round-trip as native XLSX styles.

  工作表支持垂直两端对齐和垂直分散对齐。网格与固定版式导出随当前行高排布文字，保留原格值和公式，两种样式均可在 XLSX 中原生保存和重开。

- Display native XLSX drawing groups in the worksheet and fixed-layout exports. Keep nested transforms and drawing order, including artwork that extends beyond its group frame, and retain the original workbook for download.

  在工作表及固定版式导出中显示原生 XLSX 绘图组合，保留嵌套变换、叠放顺序及超出组框的内容，并提供原工作簿下载。

## 0.3.0

### Patch Changes

- Add cell comments with replies, resolution and author permissions. Keep comments with their cells through structural edits, room history, and XLSX saves. Comment writes from the workbook assistant require approval.

  新增可回复和解决的单元格评论，并按作者及房间权限管理。评论随单元格结构调整、协作记录和 XLSX 保存同步保留。表格助手发表或修改评论需要审核。

- Match the worksheet checkbox's dimensions, corners, and colors to the QuireKit Checkbox used in the blank-cell chooser. Existing data rows display unchecked boxes immediately after setting the column type.

  格内复选框与空格选择弹层共用 QuireKit Checkbox 的尺寸、圆角和配色。设置复选框列后，已有数据行立即显示未勾选框。

- Use Checkbox theme colors in the grid. Pressing Space on a selection toggles existing checkboxes and keeps blank cells empty. On a single blank cell, Space opens the checkbox state chooser.

  网格沿用 Checkbox 主题颜色。选区内按空格只切换已有复选框，空白格继续留空。单个空白格按空格可打开复选状态选择器。

- Insert copied rows or columns from the heading menu, including between sheets in the same workbook. A single workbook operation adjusts formulas, retains styles and dimensions, and supports undo, collaboration, AI review, and XLSX round trips.

  支持从行列标菜单插入复制的整行或整列，也可在同一工作簿的不同工作表之间使用。公式、样式和尺寸由同一次工作簿操作处理，支持撤销、共编、AI 审阅和 XLSX 保存重开。

- Create dashboard sheets with live metrics, grouped charts, and notes. Configure their sources and layout, review the same workbook commands in the assistant, and retain dashboard settings when reopening XLSX files in QuireKit. Export the full dashboard as PNG or PDF, or copy it as an image.

  在工作簿内创建仪表盘，添加随来源更新的统计卡、分组图表和文本。可配置来源和布局，在助手中审阅同一组工作簿命令，并在 QuireKit 重开 XLSX 时恢复配置。支持导出整张仪表盘为 PNG、PDF 或复制为图片。

- Pick a range from a local XLSX to create a workbook link. Refresh or change the source from another selected file, with shared recalculation, undo, and native XLSX export.

  从本地 XLSX 框选区域创建跨工作簿引用。可重新选择来源文件以更新或更换引用，并在协作、撤销及原生 XLSX 导出时保留引用和计算结果。

- Preserve authored chart backgrounds and outlines in XLSX previews and exports. Render manual pie and doughnut placement, rotation, and slice paint so worksheet cells can show through transparent charts.

  XLSX 预览和导出保留原生图表填充与边线。饼图和环形图按手工绘图区、起始角和扇区样式绘制，透明区域可显示下方单元格。

- Mount a real browser worksheet over the workbook session, keep native cell edits in canonical history, and open and save the supported XLSX cell and formula subset through a shared package writer.

  浏览器工作表接入工作簿会话，格内输入与 AI 修改共用历史。XLSX 支持的单元格和公式通过同一包写出路径完成打开与保存。

- Edit native table column headings through the grid, formula bar, clipboard, and workbook assistant. Structured references follow the renamed columns through undo, collaboration, and XLSX export.

  支持通过网格、公式栏、剪贴板和工作簿助手编辑原生表列标题。结构化引用跟随列名更新，并支持撤销、协作和 XLSX 导出。

- Apply, clear and reapply filters on native Excel tables from the workbench or assistant. Table filters keep independent row visibility, recalculate subtotals and persist through room replay, undo and XLSX reopen.

  支持在工作台或 AI 助手中应用、清除和重新应用原生 Excel 表格筛选。各表独立记录筛选隐藏行并重算分类汇总，支持协作同步、撤销及 XLSX 重开。

- Add a column menu button, clearer type and filter icons, and a compact filter and date layout. Tab through dropdown option inputs in order. Choose a checkbox state in an empty cell without filling the column. Save and reapply independent structured table and table filter sort criteria through the workbench or AI.

  在活动列增加菜单按钮，完善列类型和筛选图标，收紧筛选和日期浮层的间距。下拉选项可按输入顺序使用 Tab。复选框列的空格可以逐格选择状态。结构化表及其筛选区域可分别保存排序条件，并在工作台或通过 AI 重新应用。

- Calculate native external workbook references from the values stored in an XLSX file. The formula ribbon shows its source directory, and saving retains the original link parts and formulas.

  原生 XLSX 的跨工作簿引用可使用文件内保存的值计算。公式区可查看来源目录，另存保留原有引用部件和公式。

- Filter PivotTable row and column fields by member or caption and sort them by caption from the report headings. Save the settings in native XLSX and use the same workbook command and review flow for AI edits.

  透视表行列标题支持成员筛选、标签条件与标签升降序。设置随原生 XLSX 保存，助手与工作台共用工作簿命令和审阅流程。

- Expand or collapse PivotTable groups on rows and columns. Preserve grouped totals, saved source records, button visibility, and independent field item states in native XLSX files.

  支持展开和折叠透视表的行列分组。汇总、缓存记录、按钮显示设置及各字段成员的展开状态可随原生 XLSX 保存重开。

- Support tabular, outline, and compact PivotTable reports with repeated labels and native XLSX round trips. Compact labels keep their typed values and carry indentation through grid formatting, clipboard formatting, and output.

  数据透视表支持表格、大纲、压缩形式和标签重复，布局可随原生 XLSX 保存重开。压缩标签保留原有数据类型，缩进随网格样式、格式粘贴和导出呈现。

- Open the cached records behind a PivotTable result as a new worksheet with an editable table. Double-click a value, use the context menu, or ask the workbook assistant. Preserve the detail option in XLSX and undo the new worksheet in one step.

  数据透视表支持双击数值、右键或通过工作簿助手将汇总对应的缓存记录展开为可编辑表格。XLSX 保存明细开关，新建明细表可以一次撤销。

- PivotTable measures can show percentages of row, column, grand or parent totals and calculate an index. The workbench and assistant keep the display setting, numeric results, and native spreadsheet errors together in the same reviewable edit and XLSX round trip.

  数据透视表支持行、列、总计和父级占比及指数。工作台和助手通过同一次可审阅的工作簿编辑保存设置、数值和原生错误，支持撤销与 XLSX 往返。

- Keep saved WPS AI formula results readable and usable in local calculations, collaboration, and XLSX export. Identify the origin of those results in the formula bar and workbook assistant.

  保留 WPS AI 公式的已保存结果，支持本地计算引用、协作和 XLSX 导出。公式栏与工作簿助手都会标明结果来源。

- Protect shared workbook selections with server-enforced write permissions. Owners can set and remove protection, and protected regions follow structural edits and their author history.

  共享工作簿支持选区写保护。所有者可从协作页或右键管理保护，服务端按当前权限校验手工操作和 AI 写入，保护范围随行列插删及撤销更新。

- Add named history, isolated XLSX previews and exports, and owner-only recovery of shared workbook versions. Restoring a version creates a new synchronized revision and preserves the previous version.

  共享工作簿新增历史版本的命名、独立 XLSX 预览和下载。所有者可将历史版本恢复为新的同步修订，恢复前的版本仍可查阅。

- Mark the selection when cutting cells and move their contents, formats, and supported formula references when pasted within the workbook. Cancel with Escape or undo the entire move at once.

  剪切时标记选区，同一工作簿内粘贴时再移动内容和格式，并更新受支持的公式引用。按 Esc 取消，或一步撤销整次移动。

- Add Simplified Chinese and English to QuireKit Sheets, with live language switching, commercial `sheets` licensing, and a compiled browser integration package.

  QuireKit 表格新增简体中文和英文界面、运行时切换、`sheets` 商业授权和可嵌入浏览器的编译包。

- Format selected characters within one spreadsheet cell from the formula bar or the in-cell editor. Use `formatCellText` through the existing workbook commands, with character formats retained through undo, XLSX import and export. Stored text opens without a synthetic apostrophe.

  支持在公式栏或单元格内为所选字符设置格式，也可通过现有工作簿命令 `formatCellText` 修改。字符格式随撤销及 XLSX 导入导出保留。双击编辑直接显示已保存的文本。

- Add a headless workbook SDK with atomic cell edits, undo and redo, native range queries, and an optional Univer calculation adapter. The AI runtime exposes the workbook through the shared Document SDK's read, edit, and help tools.

  新增无界面工作簿 SDK，提供原子提交、撤销与重做、原生区域查询及可选的 Univer 计算适配器。AI runtime 通过 Document SDK 共用的读、写和帮助工具访问工作簿。

- Create native Excel tables from a range, then rename or resize supported tables while keeping associated formulas in sync. The workbook editor and assistant share reviewable edits, undo, room replay, and native XLSX export.

  支持从选区创建原生 Excel 表格，重命名或调整支持的表格范围，并同步更新相关公式。工作台和助手共用可审阅的编辑、撤销、房间重放和 XLSX 原生导出。

- Convert a native table to a regular range while preserving cell content and appearance. Dependent formulas keep working, and the same workbook command supports review, undo, collaboration and XLSX export.

  支持将原生表转换为普通区域，保留格内数据和外观并更新依赖公式。工作台和 AI 共用工作簿命令，支持审阅、撤销、协作和 XLSX 导出。

- Group and collapse worksheet rows and columns, with nested display levels, independent row visibility, history, collaboration and native XLSX outlines. The data ribbon, heading menus and AI tools use the same workbook commands.

  支持行列分组、嵌套折叠和分级显示，保留独立的行列隐藏状态，并接通撤销、协作和原生 XLSX 大纲。数据功能区、行列标题菜单和 AI 使用同一套工作簿命令。

- Insert and delete whole worksheet rows and columns in one reversible transaction. Relocate local formulas, authored styles, and native XLSX layout records. The workbook toolbar and shared AI commands use the same structural history.

  在一次可撤销的事务里插入和删除工作表整行整列，更新本地公式引用、单元格格式和原生 XLSX 版式。表格工具栏和中央 AI 命令共用结构历史。

- Switch a shared workbook between automatic and manual calculation. Manual calculation retains prior formula values during input edits and evaluates newly written formulas once. Pending values, the calculation mode and the results of switching back to automatic persist through collaboration, undo and XLSX.

  支持在工作簿中切换自动与手动计算。手动模式下保留已有公式结果，并对新增公式求值一次。待重算状态、计算模式和切回自动时的计算结果随协作、撤销和 XLSX 保存。

- Add reversible worksheet auto-fill for numeric series, numbered identifiers, formulas and formats. Use Univer's selection handle for the drag preview and publish the result through the workbook command.

  支持数字序列、文本编号、公式和格式的单元格填充。拖动时沿用 Univer 的网格预览，提交和撤销由工作簿命令处理。

- Apply cell formatting through the workbook command and history. Render and save native XLSX styles for values, formulas and blank cells. The shared AI tools can inspect and review formatting.

  通过工作簿命令与历史设置单元格格式。值、公式及空白格的样式随网格显示和原生 XLSX 保存。中央 AI 工具可读取和审阅格式。

- Support authored web, email, and worksheet links from the workbook editor and SDK. Keep link targets independent of the original cell values, preserve links through typed clipboard transfers and collaboration, and import and export native XLSX hyperlinks.

  支持在工作台和 SDK 中编辑网页、邮件及工作簿内部链接。链接目标可独立于格值调整，随工作簿剪贴板及共编同步，并按原生格式导入和导出 XLSX。

- Support local PNG and JPEG cell values and sparse image columns. Share media through workbook history and collaboration, reuse image references in the workbook SDK, and save supported pictures as native XLSX values. Preserve changes to styled characters when saving an existing XLSX.

  支持 PNG、JPEG 格内图片值和稀疏图片列。图片媒体可随工作簿历史及共编同步，工作簿 SDK 可复用已有资源，支持的图片写入原生 XLSX。保存已有 XLSX 时保留局部字符样式修改。

- Resolve embedded Excel and WPS cell images from local XLSX media. Display PNG and JPEG images in their cells with viewport-driven thumbnail decoding and retain the original read-only file.

  读取 XLSX 原件中的 Excel 格内图片和 WPS DISPIMG。本地 PNG、JPEG 在其单元格内按视口解码和显示，支持只读查看及原件下载。

- Select worksheet cells by value type, formula result, visibility and other location criteria. Keep disjoint selections exact when applying styles or clearing cells, and copy same-column selections as compacted rows.

  按常量、公式结果、空值、可见状态等条件选择单元格。格式与清除操作可覆盖多个实际选区并一次撤销，共用列范围的选区可按行压缩复制。

- Select imported worksheet charts as drawing objects and highlight their resolved worksheet data ranges.

  按工作表对象选中导入的图表并突出显示对应的数据区域。

- Insert Boolean checkboxes in selected cells or configure them from a column's starting row, with undo, XLSX round-tripping, collaboration, and AI review.

  支持在选区插入布尔复选框，或从列标右键指定复选框的开始行，并接入撤销、XLSX 保存重开、协作及 AI 审阅。

- Sort visible records by cell fill, font color or no fill from filter headers and the Data dialog. Native tables keep their headings, totals and filters. Sorting updates the mounted grid and saves the reordered records to XLSX.

  表头筛选和数据页支持按填充色、字体色与无填充排列可见记录，原生表保留表头、汇总行及筛选。网格就地更新，XLSX 保存调整后的记录顺序。

- Create and edit conditional data bars with numeric thresholds, signed colors, axis positions, and optional value labels. Review AI changes through the same workbook command. Keep supported rules editable after exporting and reopening XLSX.

  支持创建和编辑条件格式数据条，配置数值阈值、正负色、坐标轴和数值显示。AI 通过同一工作簿命令提交审阅。导出并重开 XLSX 后，仍可编辑已支持的规则。

- Add editable conditional formatting rules and duplicate-frequency reports. The workbook, grid, and AI tools share rule commands and history. XLSX files store native differential styles and charts.

  新增可编辑的条件格式规则与重复次数报表。工作簿、网格与 AI 工具共用命令和历史。XLSX 保存原生差异样式与图表。

- Add worksheet context menus, column validation controls, and a searchable formula library with parameter guidance. Persist known future function names in native XLSX formulas.

  新增单元格、行标和列标的右键操作、列类型设置，以及可搜索的函数库和公式参数提示。已知的未来函数以原生 XLSX 公式写出。

- Add native worksheet data validation with typed dropdowns, input prompts, and explicit confirmation of advisory warnings. Rules share the workbook transaction, history, and AI command catalog and round-trip through supported XLSX files.

  新增原生工作表数据有效性、保留数据类型的格内下拉、输入提示及可确认的错误警告。规则与 AI 共用工作簿命令、事务和历史，并支持常规 XLSX 保存重开。

- Use compact default worksheet dimensions in the canvas and in new XLSX worksheets. Preserve imported dimensions and fit active-cell controls within their visible cell.

  压缩默认的工作表行高和列宽，画布与新建 XLSX 使用同一组尺寸。保留导入尺寸，使活动格内的控件适应可见格框。

- Add workbook and worksheet defined names for absolute ranges and constants. Names can be located, used in formulas, edited in one transaction, shared, and preserved in native XLSX files.

  新增工作簿和工作表的绝对区域名称与常量名称，支持定位、公式引用、事务编辑、协作及原生 XLSX 保存。

- Use dependency-based automatic calculation after ordinary cell edits, including cross-sheet formulas. This speeds up editing, undo, and redo in large workbooks.

  普通单元格编辑后按依赖重算，更新本表与跨表公式，缩短大工作簿的编辑、撤销和重做耗时。

- Support ordered multi-selection and colored labels in worksheet dropdown lists. Preserve the settings through undo, collaboration, and XLSX reopen, and show both options in AI edit review.

  支持依点击顺序录入的下拉多选和带颜色的选项标签。设置随撤销、协作和 XLSX 重开保留，并在 AI 审阅中展示。

- Calculate dynamic array formulas as a single authored cell with derived results. Publish the same array and dependent values through the grid, collaboration, history and native XLSX. AI can inspect derived values in a private draft and review the affected ranges before publishing.

  支持在单个源单元格输入动态数组公式，让网格、协作、撤销和 XLSX 共用同一轮数组及依赖结果。AI 可读取草稿中的派生值，并在审批前展示受影响的范围。

- Choose a fill mode after dragging the fill handle. Switching modes restores the appropriate original destination values or styles and remains one undoable action in local and shared workbooks.

  拖动填充柄后可切换填充方式。切换时按所选方式恢复目标原有的值或样式，本地和共享工作簿均可一次撤销。

- Reuse parsed formulas for repeated row calculations when opening a workbook. Keep each cell's original formula available for editing, reference tracing, and XLSX export.

  打开工作簿时复用纵向填充算术公式的解析结果。每格保留原公式，供编辑、引用追踪和 XLSX 导出使用。

- Add worksheet filter controls to visible header cells. Review values and counts, apply or clear one column's criteria, and sort visible records through the existing worksheet transactions.

  在工作表可见表头提供筛选下拉。可查看值与计数，通过现有工作簿事务应用或清除一列的条件，以及排序可见记录。

- Insert local PNG and JPEG pictures above worksheet cells, then drag, resize, or delete them. Save supported pictures as native XLSX drawings and review picture edits made by the AI assistant with the same workbook history and permissions.

  支持在工作表上插入本地 PNG 与 JPEG 浮动图片，并拖动、缩放或删除。支持的图片以原生 XLSX 绘图保存。助手修改图片可按工作簿权限审阅，也可撤销和重做。

- Insert worksheet shapes and multiline text boxes, then edit, move, resize, or delete them. Supported drawings save as native XLSX and export as vectors in PDF. The assistant uses the same workbook commands, approvals, and undo history.

  支持插入工作表形状和多行文本框，并编辑、移动、缩放或删除。支持的绘图以原生 XLSX 保存，并以向量输出到 PDF。助手与手工操作共用工作簿命令、审阅和撤销记录。

- Create and edit formula-based conditional formats in the sheet editor and through the workbook SDK. Rules update with calculated values, follow copied references, and round-trip through supported XLSX files.

  支持在工作台和工作簿 SDK 中创建与编辑自定义公式条件格式。规则随计算值更新，复制时平移相对引用，并可在受支持的 XLSX 中保存重开。

- Trace direct formula precedents and dependents from the workbook calculation at a known revision. The formula ribbon and the assistant use the same paginated query across worksheets. Locate referenced cells and follow formulas through the dependency graph.

  按工作簿的计算修订追踪公式的直接引用和从属公式。公式工具栏和助手共用分页查询，支持跨表定位，并从列表里的公式格继续追踪。

- Apply custom formula validation to a worksheet range with relative references. Validate typed, pasted, and AI-authored inputs against the same candidate workbook, and save rules in native XLSX.

  支持对工作表范围设置带相对引用的自定义公式校验。输入、粘贴和 AI 编辑根据同一候选工作簿校验，规则随原生 XLSX 保存。

- Wait for the worksheet's render controllers before publishing the initial selection and replay pending navigation on the ready grid.

  工作表的渲染控制器就绪后发布初始选区，并处理等待中的定位操作。

- Return row visibility directly for an empty filter chain. Active filters use Univer's registered handlers.

  筛选拦截链为空时直接返回行可见性。启用筛选时沿用 Univer 已登记的处理器。

- Resize rows and columns from their visible boundaries. Double-click or use the heading menu to fit displayed content, with workbook undo, collaboration, and XLSX round-tripping.

  支持拖动行列标边界调整尺寸，双击或从右键菜单按显示内容自动适合，并随工作簿撤销、协作及 XLSX 保存重开。

- Configure workbook iteration, its round limit, and convergence threshold through the native formula engine. The formula ribbon and assistant share a reversible workbook command. Collaboration synchronizes the settings, and XLSX saves them with the calculated formula caches.

  通过原生公式引擎设置迭代计算、最大次数及误差。公式区与 AI 共用可撤销的工作簿命令，协作同步设置，XLSX 保存选项及计算缓存。

- Add a searchable workbook shortcut directory with platform key labels. Bind common worksheet, formatting and clipboard actions to the same commands used by the ribbon, and preserve typed cells from keyboard copy.

  新增可搜索的工作簿快捷键目录，根据系统显示键位。定位、格式、筛选和选择性粘贴复用现有命令，键盘复制保留选区的公式和单元格格式。

- Insert or delete a selected rectangle from the cell context menu or Insert ribbon and shift its lanes. Preserve affected references, styles, rules and discussions through workbook history, collaboration and XLSX round trips.

  从单元格右键菜单或插入功能区局部插删，支持向下、右、上、左移动。受影响的引用、样式、规则和评论随工作簿历史、协作与 XLSX 保存重开恢复。

- Merge and split worksheet cells through reversible workbook commands. Keep formula references, editable anchors, explicit confirmation, grid projection, AI review, and native XLSX merge ranges consistent.

  通过可撤销的工作簿命令合并和拆分单元格。同步处理公式引用、格内编辑、覆盖确认、网格显示、AI 审阅及原生 XLSX 合并范围。

- Create and edit range-bound worksheet charts through the shared workbook commands. Keep chart placement, data sources, formula values, AI review, and undo consistent when saving and reopening supported XLSX files.

  通过统一工作簿命令创建和编辑绑定单元格区域的图表。图表位置、数据源、公式值、AI 审阅及撤销使用同一套工作簿事务，受支持的图表可保存为原生 XLSX 并重新打开。

- Add worksheet number format settings, live previews, and per-cell decimal adjustments. Preserve values and formulas while formatting, and preserve literal input in Text-formatted cells.

  添加工作表数字格式设置、实时预览和逐格小数位调整。设置格式时保留原始值和公式，文本格式的单元格按字面录入。

- Preview and download worksheets as paginated PDF or PNG and JPEG images. Export visible cells, formatting, and drawings from the confirmed workbook revision.

  支持预览和下载分页 PDF、PNG 和 JPEG。导出已确认修订的可见单元格、格式和绘图。

- Apply personal or shared filters to worksheet ranges and native tables. Viewers can filter their own session, download its results and return to the current shared view. Filter changes reuse the mounted grid and preserve the logical scrolling position.

  普通区域和原生表支持个人或共享筛选。查看者可以筛选当前会话、下载结果并返回最新共享视图。更新筛选时复用已挂载的网格并保留逻辑滚动位置。

- Show other participants' live selections across frozen panes and browse confirmed workbook and cell history. The room keeps selection updates separate from durable edits and traces cell history through row and column changes.

  在冻结窗格中显示其他成员的实时选区，并按工作簿或单元格查看已确认的修订记录。选区更新与正式编辑分开传输，单元格历史随行列变化追溯原位置。

- Set a progress column from a chosen row, enter or paste percentages, and retain numeric values, data bars, and validation through XLSX round trips.

  可从指定行启用进度列，输入或粘贴百分比，保存和重开 XLSX 时保留比例数值、数据条与校验。

- Recalculate the entire workbook or a single worksheet from the formula ribbon, the keyboard, or the assistant. The same calculated results are used for approval, undo, collaboration, and reopening a saved XLSX file.

  可从公式区、快捷键和 AI 重新计算整本工作簿或当前工作表。审批、撤销、协作和重新打开 XLSX 使用同一轮公式计算结果。

- Preserve the partially scrolled worksheet position when resizing rows or columns and when undoing or redoing the resize.

  调整行高或列宽及撤销重做时，保留工作表的格内滚动偏移。

- Release backing pixels from retired worksheet canvases and viewport buffers when replacing or closing a workbook grid.

  替换或关闭工作簿网格时，立即释放已退役画布和窗格缓冲的像素内存。

- Add editable row heights, column widths, and manual visibility with workbook history, XLSX round-tripping, collaboration, and AI review.

  支持设置行高与列宽、手工隐藏与恢复，并接入工作簿撤销、XLSX 保存重开、协作及 AI 审阅。

- Add selective paste for values, formulas, formats, number formats, conditional formatting, transposition, and visible rows. Translate copied references and publish the input and format changes in one undoable workbook revision.

  补齐值、公式、格式、值和数字格式、条件格式、转置及可见行的选择性粘贴。复制公式按目标位置平移引用，输入和格式在同一次工作簿修订中提交与撤销。

- Speed up edits in sheets with long runs of filled arithmetic formulas by reusing their parsed anchor during edit-driven dependency scans.

  编辑后的依赖重算复用连续填充算式的起始格解析结果，加快含大量逐行公式的工作表编辑。

- Translate each shared formula member's references once per native dependency index insertion.

  共享公式成员在每次登记原生依赖索引时只平移一次引用范围，降低大表重算的临时分配。

- Reuse native lexer and syntax trees across verified shared scalar formulas, including during the initial full calculation.

  已验证的标量填充公式在首次全量计算及后续重算时共用原生词法树和语法树。

- Sort regular worksheet ranges by multiple keys and apply ordinary column filters through the shared workbook commands. Keep formulas, formatting, row visibility, and undo consistent across the grid, AI review, and supported native XLSX files.

  通过统一的工作簿命令对普通区域执行多键排序和列筛选。网格、AI 审阅和受支持的原生 XLSX 共用公式、样式、行可见性与撤销能力。

- Initialize Univer formulas directly from validated worksheet inputs to reduce temporary memory when opening large workbooks. Existing calculation factories can continue to use workbook checkpoints.

  Univer 首次计算直接读取已校验的工作表输入，减少打开大工作簿时的临时内存。现有自定义计算器仍可使用工作簿检查点。

- Read sparse workbook inputs directly when mounting the grid and retain only the display fields needed to refresh formula cells.

  网格挂载直接读取稀疏工作簿输入，公式格保留刷新显示所需的字段。

- Collect hidden rows from the sparse layout and committed filter masks in headless calculation. Build ordered workbook checkpoints with fewer temporary cell arrays.

  无界面计算从稀疏行属性及已提交筛选掩码收集隐藏行。按规范顺序生成工作簿检查点时减少临时单元格数组。

- Reference the live output of a dynamic array with A1# in formulas and defined names. Keep the references intact when editing worksheets, sharing changes, undoing an edit or saving to XLSX. Workbook AI can review the calculated result and identify formula-like literal text.

  公式和定义名称支持用 A1# 引用动态数组当前的结果区。引用随工作表编辑、协作、撤销和 XLSX 保存保留。工作簿 AI 可审阅计算结果，并识别看似公式的字面文本。

- Keep the current sheet canvas mounted during row and column sizing, including undo and redo. Restore worksheet history and clipboard shortcuts after cell selection. Keep the formula catalog panes aligned and its footer stable while paging and searching.

  调整行高和列宽及撤销重做时保留现有画布。恢复单元格选区下的撤销、重做和剪贴板快捷键。函数库分页与搜索时保持面板对齐和底部操作区稳定。

- Add a format painter with single and repeat modes and table style previews in Home and Efficiency. Apply styles through reversible workbook edits that preserve cell inputs and save as ordinary XLSX formatting.

  开始页支持单次和连续格式刷，开始与效率页都可预览并应用表格样式。格式通过工作簿事务统一保存和撤销，保留原输入，并写入原生 XLSX 样式。

- Set email, website, mobile number, and resident ID column types. Preserve literal digits and prefixes, validate edits, and retain native links through XLSX round trips.

  支持设置电子邮箱、网址、手机号码和身份证号码列类型，校验输入并保留号码的完整字符、前缀及 XLSX 原生链接。

- Extract unique displayed values from a workbook selection into a new worksheet. The worksheet editor and AI use the same format-aware preview, write, and undo.

  将选区里的唯一显示值提取到新工作表。工作台与 AI 共用遵循单元格数字格式的预览、写入和撤销。

- Keep the worksheet scroll position when selecting a range whose anchor is already visible.

  定位到首格已可见的区域时保留工作表滚动位置。

- Add, duplicate, rename, reorder, and delete worksheets through one reversible workbook command catalog. Maintain local formula references, the active grid selection, and supported native XLSX parts, and review worksheet changes through the shared AI tools.

  工作簿的统一可撤销命令支持新建、复制、重命名、调序和删除工作表，维护本地公式引用、网格选区与受支持的原生 XLSX 部件，并通过中央 AI 工具审阅工作表变更。

- Save worksheet zoom, gridlines, row and column headings, and leading frozen panes through the shared workbook command. Keep these settings consistent in the grid, AI review, undo, and supported XLSX files.

  通过统一工作簿命令保存工作表缩放、网格线、行列标和冻结窗格。网格、AI 审阅、撤销和受支持的 XLSX 使用同一套设置。

- Filter worksheet lists by criteria ranges, remove duplicate records, or copy matches with an exact destination preview. Preserve independent manual hiding across XLSX reopen. The assistant can preview and approve filtering and copying together using recalculated workbook results.

  工作表可按条件区域筛选、保留不重复记录，或预览实际写入范围后复制结果。XLSX 重开保留独立的手工隐藏。助手可以基于工作簿重算结果预览筛选与复制，并在一次审批中提交。

- Move entire rows or columns by dragging the selection border or entering a destination in the heading menu. Preserve formulas, styles, dimensions, and undo through the workbook transaction, including AI review, shared editing, and XLSX round trips.

  支持拖动选区边缘移动整行或整列，也可从行列标菜单输入目标。公式、样式、尺寸和撤销由同一工作簿事务维护，适用于 AI 审阅、协作编辑及 XLSX 保存重开。

- Use the cell-selection cursor over worksheet cells. Keep the cursor for row and column resizing, filling, and text editing on the controls that own those interactions.

  工作表普通单元格使用十字选格光标。调整行列尺寸、填充和编辑文字时，由对应控件显示光标。

- Create and edit native two- and three-color scales with fixed values, percent or percentile thresholds. Preserve the computed fills in the grid, color filters, sorting and worksheet output, with reviewable AI edits and native XLSX round trips.

  支持创建和编辑原生双色与三色色阶，可设置固定数值、百分比或百分位。网格、按颜色筛选和排序及工作表输出共用取色，支持 AI 审阅与 XLSX 保存重开。

- Classify worksheet values with conditional icon sets. Edit thresholds, comparison operators, icon order and value visibility. Share the same result across the worksheet, exported images and PDFs, AI review, and native XLSX files.

  使用图标集对工作表数值分档，支持编辑阈值、比较方式、图标次序及数值显示。工作表、图片与 PDF 输出共用分档结果，并支持 AI 审阅及原生 XLSX 保存重开。

- Use worksheet formulas as numeric thresholds in data bars and color scales. The grid, color filtering and worksheet output follow published calculation results. Edit thresholds in the rule manager, review AI edits, and retain the formulas in XLSX.

  数据条和色阶可使用工作表公式作为数值阈值。网格、按颜色筛选及工作表输出随工作簿重算更新，支持在规则管理器编辑、审阅 AI 修改及通过 XLSX 保存重开。

- Attach worksheet connector endpoints to native shape connection sites. Bound endpoints follow moving, resizing, and rotating shapes. Bindings travel through workbook history, collaboration, AI review, exports, and native XLSX.

  工作表连接符的端点可以吸附到图形连接点，随图形移动、缩放和旋转。连接关系参与撤销、协作、AI 审阅、导出和原生 XLSX 保存。

- Add editable worksheet lines and connectors with directional end markers, drag handles and native XLSX round-tripping. Their appearance and position also carry through image and PDF output, collaboration, undo and AI review.

  支持在工作表内插入、编辑和保存带端点标记的直线、肘形和曲线连接符。端点与折弯手柄可拖动，绘图支持图片和 PDF 输出、协作同步、撤销及 AI 审阅。

- Publish read-only queries from a shared worksheet range. Owners choose required conditions and visible result fields, then issue a link and access code. Queries use the latest confirmed workbook display values.

  支持从共享工作表选区发布只读查询。所有者指定必填条件和结果字段，生成查询链接和访问码。查询读取工作簿最新确认修订的显示值。

- Rotate worksheet shapes, text boxes and floating pictures around their centers. Preserve the angle in workbook history, collaboration, XLSX and visual exports, and expose it to the assistant through the same workbook commands.

  支持形状、文本框和浮动图片绕中心旋转。工作簿历史、协作、XLSX 和视觉导出保留角度，助手通过相同的工作簿命令读写角度。

- Include records after blank rows in an ordinary worksheet filter and extend its range as data is entered. Keep the current filter criteria and hidden rows until the filter is reapplied. Save the setting in XLSX and let the workbook assistant propose the same change for review.

  普通筛选可以纳入空行后面的记录，随录入扩展范围，并在重新应用前保留现有条件和隐藏行。XLSX 保存跟随设置，工作簿助手也可提交同样的变更供审阅。

- Use Excel row formulas in advanced filter criteria. Preview, apply, reapply and copy matches through the same workbook calculation. The workbench and assistant use the same review and undo behavior.

  高级筛选支持按 Excel 规则逐行试算公式条件。预览、应用、重新应用和复制共用工作簿计算，工作台与助手沿用同一审阅和撤销流程。

- Sort column records from left to right by one or more worksheet rows. The Data dialog and AI share the same command, with color keys, relative formulas, preserved hidden columns, undo, collaboration, and XLSX round trips.

  普通区域可按一个或多个工作表行从左到右排序。数据对话框和 AI 共用工作簿命令，支持颜色、相对公式、隐列原位保留、撤销、协作和 XLSX 保存重开。

- Let cell hyperlinks target workbook and worksheet defined names and preserve them as native XLSX destinations. The worksheet ribbon also inserts symbols into the active cell draft at the caret or character selection.

  单元格链接可指向工作簿和工作表的定义名称，并按原生 XLSX 目标保存。工作表的插入功能区可从符号面板向当前草稿的光标或字符选区插入符号。

- Sort a filter range in one worksheet session. The grid starts after its native services register and maps selection, edits and clipboard operations to the underlying workbook records.

  支持在当前会话对筛选区域排序。网格在原生服务注册后启动，按对应的工作簿记录处理选区、编辑和剪贴板操作。

- Keep conditional data bars and progress bars in worksheet image and PDF output. Copy an authorized range as a PNG from the worksheet context menu.

  工作表图片和 PDF 保留条件格式数据条及进度条。通过网格右键菜单将有读取权限的选区复制为 PNG。

- Project optional reading overlays for the active row and column, alternating rows, and a soft worksheet tint. Clip them to the native panes and keep them aligned with scroll, zoom, and row sizing.

  为高亮活动行列、隔行标记和护眼底色提供可选的阅读视图投影。按原生窗格裁剪，并与滚动、缩放和行高对齐。

- Highlight cells that contain, exclude, start with, or end with text. Compare against literal text or the result of a worksheet formula. Edit and review these rules in the workbench, filter by the resulting colors, and retain the rules in XLSX.

  按文本包含、不包含、开头或结尾高亮单元格，比较值可直接输入文字或使用工作表公式。工作台支持编辑、AI 审阅和按命中颜色筛选，保存为 XLSX 后可重新打开规则。

- Preserve native worksheet visibility on XLSX open and save. Add reversible hide and unhide commands to worksheet tabs and the workbook assistant, with synchronized visibility in shared sessions.

  打开和保存 XLSX 时保留原生工作表可见性。工作表标签和工作簿 AI 助手支持可撤销的隐藏与恢复命令，共享会话同步可见状态。

- Apply text or local image watermarks to a worksheet or the whole workbook. The repeating background supports undo, live collaboration and native XLSX round trips. The workbook assistant can reuse or remove existing watermarks through the same commands.

  支持对当前工作表或整个工作簿应用文字和本地图片水印。平铺背景支持撤销、实时协作及原生 XLSX 往返。工作簿助手可以通过同一组命令复用或移除已有水印。

- Fit automatic worksheet rows to wrapped text on open and after content, format, or column width changes. Keep fixed row heights and XLSX height settings.

  打开工作表及更改内容、样式或列宽后，自动行高随换行文本调整。保留固定行高与 XLSX 的行高设置。

- Read large worksheets in batches and reduce temporary allocations when opening XLSX files. The reader retains native metadata, cell values, and the original package for write-back.

  大工作表按批读取行数据，减少打开 XLSX 文件时的临时内存。保留原生元数据、单元格内容及用于写回的原件。

- Preview embedded floating PNG and JPEG images at their native XLSX anchors and include them in image and PDF exports. Preserve the original package for download.

  在原生 XLSX 锚点预览嵌入式 PNG 和 JPEG 浮动图片，并将图片包含在图像和 PDF 导出中。保留可原样下载的源文件。

- Reduce XLSX import allocations by letting the workbench reuse immutable source cell records and avoiding temporary child lists for single XML lookups. Release the authored checkpoint after the headless calculation model initializes.

  工作台打开 XLSX 时复用不可变的源单元格记录，查找单个 XML 子节点时省去临时列表。无界面计算模型完成初始化后释放输入检查点。

- Edit data in supported native XLSX tables while preserving their definitions. Structured references recalculate after edits, and the workbook assistant can discover the table and its exact column names before staging a formula.

  支持编辑普通 XLSX 原生表的数据并保留表定义。修改后重算结构化引用，工作簿助手可查询表名和准确的列标题，再暂存引用公式供审阅。

- Preview native XLSX table styles and inspect saved column filters. Preserve source theme colors, authored formats, and original downloads.

  预览原生 XLSX 表格样式并查看列筛选条件。保留原件主题色、单元格格式和原件下载。

- Preview supported source conditional formulas, borders, and fixed data bars in read-only XLSX workbooks while preserving the original download.

  在只读 XLSX 中显示支持的公式条件格式、边框及固定阈值数据条，保留原件下载。

- Support native XLSX shrink-to-fit formatting in the worksheet, alignment menu and exports. Keep glyph measurement and drawing consistent for large titles and mixed-language text.

  支持 XLSX 的原生缩小字体填充格式，可在网格、对齐菜单和导出中使用。统一大字号标题和中英混排文字的字形测量与绘制。

- Display imported workbook layouts, cell formats, merged ranges, and anchored chart previews from the original XLSX package.

  呈现 XLSX 原文件的行列布局、单元格格式、合并区域和锚定图表预览。
