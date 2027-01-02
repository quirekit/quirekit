# @quirekit/xlsx

## 0.5.4

### Patch Changes

- Keep the automatic refresh setting for a merged table when you save and reopen an XLSX file after changing only that setting.

  在 XLSX 文件中单独开启或关闭合并结果的「数据自动更新」后，保存并重新打开文件会保留所选设置。

## 0.5.3

## 0.5.2

## 0.5.1

### Patch Changes

- Show stock prices and sparse surface grids in presentations and imported workbooks using the same price ordering and color scale as Word previews. Preserve gaps and draw positive and negative percentage stacks on their own sides of zero.

  幻灯片和导入的工作簿现可按 Word 预览的价格顺序和色阶显示股价图与曲面图。缺失数据保留原位，百分比堆叠图的正负数分别在零轴两侧计算。

## 0.5.0

## 0.4.0

### Patch Changes

- The offline XLSX viewer now stores consecutive numeric cells more compactly without rounding values or increasing the memory budget. Range download and import actions stay visible at the bottom of the viewer, including on narrow screens.

  离线 XLSX 查看器对连续数值采用更紧凑的索引，保持原始精度和内存上限。下载范围副本和预览导入固定在窗口底部，窄屏也能直接操作。

- Desktop users can try editing existing values in large numeric XLSX sheets. Packed rows and targeted writes reduce the memory needed to open and save files. The editor checks whether the output can reopen before delivering it.

  桌面端可尝试编辑大型数值明细中的已有单元格。工作簿紧凑存储连续数值，按修改行写回，交付前检查保存结果的重开容量。

- Edit unrelated sheets in local XLSX templates that have a single fixed-size column, line or pie chart on a separate sheet. The chart sheet and its references stay read-only, with an original download and native parts preserved on save. Hosts can preload chart code for offline use.

  本地 XLSX 模板在独立工作表上包含一张符合条件的单格锚定柱形图、折线图或饼图时，可编辑其他工作表。图表及其源数据保持只读，支持下载原件，保存时原样保留相关部件。宿主可以提前加载图表代码以便离线查看。

- Desktop users can open large XLSX ledgers with same-row arithmetic and cross-sheet references in a local, cancellable calculation mode. Editing an input recalculates the affected rows, and saved copies include refreshed formula results.

  桌面端可在本地分批重算含同行算术及跨表引用的大型 XLSX 台账。打开时可查看进度和取消，改值后重算涉及的行，保存副本时写入新的公式结果。

- Offline XLSX preview retains only the shared strings used by the selected worksheet. You can cancel while the remaining text is checked. Workbooks with at least 2 MiB of expanded shared strings open in preview before you choose whether to edit.

  离线查看 XLSX 时只保留所选工作表引用的共享文本，核对其余文字期间可以取消。共享文本展开达到 2 MiB 时会先进入查看窗口，再由你决定是否尝试编辑。

- Sheets can open saved TRANSLATE and DETECTLANGUAGE results without contacting a translation service. Formulas that reference them use the original text until the source or language changes. The editor warns you before saving results that need recalculation.

  表格可直接读取文件中 TRANSLATE 和 DETECTLANGUAGE 的保存值，无需调用翻译服务。引用这些结果的公式会使用文件中的文本。当原文或语言参数改变时，受影响的结果会失效，保存前会提示需要重算的单元格。

- Dense numeric worksheets with explicit cell styles can now open within the existing editing budget. Editing amounts preserves their source number formats and the original XML of adjacent values.

  带逐格样式的连续数值明细可以在原有编辑预算内打开。修改金额时保留原数字格式和相邻单元格的原始标记。

- Sheets now displays saved FORECAST.ETS results when the referenced numbers can be checked, including references to other sheets. Changing an input invalidates the old result and warns you before saving. You can download the original local file or undo the edit to restore the saved values.

  表格现在会在引用的数值可核对时显示文件保存的 FORECAST.ETS 系列预测结果，支持跨表引用。修改源数据后，旧预测值会失效，保存前会提示受影响的单元格。可以下载本地原件，也可以撤销修改来恢复原值。

- Workbooks with nested MAP and LAMBDA formulas can be reopened and recalculated after saving. Editing an unrelated header also preserves saved Excel forecast results and their dependents when the same-sheet inputs can be verified as unchanged.

  包含 MAP 嵌套 LAMBDA 公式的工作簿可以在保存后重新打开并继续计算。修改无关表头时，若能确认同表引用的输入未变，导出的 XLSX 会保留原有预测值和相应下游结果。

- Large reports with editable in-cell images load and save one image at a time in the local browser. You can cancel opening without losing your current work. The values-only preview flags saved errors that may stand in for images and explains what gets copied.

  含可编辑格内图片的大型报告可以在本地浏览器逐张载入和保存图片。取消打开后能继续原来的编辑。按值查看时会提示哪些错误值可能代表格内图片，并说明提取范围时会复制哪些内容。

- Large worksheet previews use less index memory for amounts with cents, repeated text and flags alongside integer columns. Range extraction preserves the original values and types.

  大表中整数列与含分币金额、重复文本和布尔值的列并存时，查看索引占用更小。按范围提取会保留原值和类型。

- Large worksheet previews now keep only the number formats in use and pack numeric columns with different formats together. Previewing and extracting values respects explicit cell and row overrides, including General.

  查看大表时只保留用到的数字格式，编号和金额等不同格式的数值列可以一起紧凑存储。预览和提取时会正确处理单元格和行上明确指定的格式，包括常规格式。

- Large workbooks with row-local formulas can now use parentheses, ROUND with a literal precision, and SUM over a single horizontal range. These formulas can refer to the same row on another worksheet. Edited rows recalculate before the workbook saves its formula results.

  大表分批重算现支持带括号的四则运算、指定位数的 ROUND 四舍五入，以及对单行连续区域使用 SUM 求和。可引用同一工作簿中其他工作表的同行数据。修改后按受影响的行重算，保存时写入最新公式结果。

- When the other sheets in a workbook contain a large amount of data, the editor keeps the local viewer open after scanning the selected sheet. You can inspect or extract the data before choosing to check the whole workbook for editing. This includes data on hidden worksheets.

  其他工作表包含大量数据时，扫描所选表后保留本地查看窗口。可以先查看或提取数据，再决定是否检查整本工作簿的编辑容量。隐藏工作表的数据也计入判断。

- The local XLSX viewer can total a column by up to 256 groups across all populated worksheet rows. Review the counts and skipped values, then jump to the first source cell for a group. The viewer keeps the open workbook and the extraction range intact.

  本地大表查看支持按另一列汇总整表数据，最多 256 组。可核对每组的数值个数、合计和跳过项，点击首项地址查看来源。当前工作簿和提取范围保持不变。

- Open and import local XLSX files up to 128 MiB, including larger image workbooks. The reader checks the expanded size, image data, populated cells and formulas across sheets before accepting a workbook. Oversized files are flagged before replacing current edits.

  本地打开和导入普通 XLSX 的文件上限提高至 128 MiB，支持包含更多图片的工作簿。读取时会检查解压体积、图片、各表的单元格和公式。选择超出文件大小限制的工作簿时，会在替换当前编辑前提示。

- View large XLSX files locally, check whole-column totals, and extract a range as a value-only copy or an undoable new worksheet. Cancelling a scan leaves the current workbook and its edits intact. Full editing retains its own capacity checks.

  现在可在本地查看大表、核对整列合计，按范围下载数值副本或导入可一次撤销的新工作表。取消扫描会保留当前工作簿和修改。完整编辑继续执行独立容量检查。

- Excel now checks that saved workbooks fit local opening limits before downloading them or sending them to a host. Rewritten rows omit redundant numeric type markers to leave room for updated formula results. If a file would exceed those limits, edits and undo history remain available.

  Excel 在下载或交给宿主保存前会检查工作簿能否满足本地打开容量要求。写回时省略行中多余的数字类型标记，为更新后的公式结果留出空间。超限时保留未保存的修改和撤销记录。

- Dense XLSX files with a single column span starting at column A can now use compact storage for supported numeric and formula rows. Editing preserves the original span hints. When a worksheet has formulas, the large workbook viewer explains that totals and extracts use saved results that may be out of date.

  带有从 A 列开始的单段列跨度提示的 XLSX 明细，现在可对符合条件的数值和公式行使用紧凑存储，编辑后保留原始跨度提示。工作表含公式时，大表查看器会提醒用户，统计和提取使用的已保存结果可能已过期。

## 0.3.3

## 0.3.2

## 0.3.1

### Patch Changes

- Copy a whole worksheet to a standalone XLSX from its tab menu. The copy keeps the worksheet's original coordinates, formatting, native tables, and formulas whose references remain available. Viewers with read access can download a copy.

  从工作表标签菜单复制整张表到独立的 XLSX，保留原坐标、格式、原生表和引用仍可用的公式。拥有读取权限的查看者可以下载副本。

- Edit fixed-size floating pictures in native XLSX files. Pictures can move with their anchor cells and keep their size as row heights and column widths change. The drawing toolbar and workbook commands can switch between placement modes.

  支持编辑原生 XLSX 中的固定尺寸浮动图片。图片可跟随起点单元格移动，在行高和列宽变化时保持尺寸。绘图工具栏和工作簿命令均可切换定位方式。

- Import selected ranges from local XLSX files into new sheets in the current workbook. Review typed values, saved formula results and number formats before committing the import as one undoable edit.

  支持将多份本地 XLSX 的选定区域导入当前工作簿的新工作表。导入前可核对类型、已保存的公式结果和数字格式，整批可一次撤销。

- Allow manual workbooks to recalculate before XLSX saves. Preserve the native save option and formula caches, and let the assistant configure the option through workbook review.

  手动计算模式支持保存 XLSX 前重新计算。保存原生选项与公式缓存，AI 可以通过工作簿审批设置此选项。

- Edit XLSX workbooks with native scalar calculated columns. Extend those formulas when rows join the table, preserve individual cell values and formulas, and include generated formulas in AI review, undo, and XLSX export.

  支持编辑含原生标量计算列的 XLSX。扩展表行时自动续填计算公式，保留单格手工输入，将生成的公式纳入 AI 审阅、撤销和 XLSX 导出。

- Filter a PivotTable by multiple typed members of a source field outside its layout. The filter updates summaries and drill-down records together and is preserved by collaboration, undo, and saving and reopening XLSX in QuireKit.

  透视表可以多选未放入报表的源字段成员。筛选同时更新汇总和明细，支持协作、撤销及在 QuireKit 中保存和重开 XLSX。

- Add worksheet slicers for ordinary PivotTables. A slicer filters connected reports together, supports undo and collaboration, and travels with its native XLSX selection, placement, and report connections.

  普通数据透视表支持工作表切片器。一个切片器可以联动筛选多张同源报表，支持撤销和协作，并将选择、位置和报表连接保存为原生 XLSX。

- Repeat worksheet rows at the bottom of each printed page in PDF and OFD. The shared print layout command supports approval and undo, and XLSX preserves the setting as the worksheet-scoped WPS print title.

  支持在 PDF 和 OFD 的每页底部重复工作表行。打印设置与 AI 共用可审阅、可撤销的工作簿命令，XLSX 使用 WPS 的工作表局部底端标题定义保存该设置。

- Save the approved reconciliation rule on its result sheet. Reuse rules in the current workbook or load them from a local XLSX to reconcile a new period, with exact column mapping, review, and undo.

  将确认过的对账口径保存在主结果表中。支持复用当前工作簿的口径或从本地 XLSX 载入上期口径，核对本期列映射与差额后生成结果，支持整笔撤销。

- Rotate and proportionally resize a worksheet drawing group with canvas handles, quarter-turn buttons, or an AI edit. The whole group updates in one undoable change and keeps its editable placement and nesting when saved and reopened as XLSX.

  支持通过画布手柄、90° 按钮或 AI 修改，整体旋转和等比缩放工作表绘图组合。变换可一次撤销，保存并重开 XLSX 后保留可编辑的位置及组合层级。

- Keep rotated XLSX drawing groups editable when their member geometry can be preserved, including nested transforms and picture reflections.

  保持可完整还原成员几何的 XLSX 旋转组合可编辑，支持嵌套变换及图片翻转。

- Add optional local PNG and JPEG compression to the workbook file-size preview. A smaller XLSX copy retains editable floating and in-cell images, their positions, and their relationships.

  文件瘦身预览新增可选的本地 PNG、JPEG 压缩。下载的 XLSX 副本保留可编辑的浮动和格内图片及其位置与关系。

- Add a workbook option to calculate at displayed precision. The editor and AI use the same reversible edit to round numeric inputs and formula results. XLSX files retain the native setting.

  新增工作簿「计算以显示精度为准」选项。编辑器和 AI 共用可撤销的工作簿命令，按数字格式舍入数值与公式结果。XLSX 保留对应的原生计算设置。

- Set cell indentation from the alignment and context menus. Indentation follows the workbook's Normal font, uses the shared formatting transaction, and stays editable in XLSX. Worksheet exports retain the corresponding text insets.

  从对齐菜单和单元格右键菜单设置缩进。缩进以工作簿的常规字体为基准，沿用统一格式事务，支持 XLSX 保存重开和工作表导出。

- Center text across a selection from the alignment menu. The cells remain independently editable, and XLSX files keep the native alignment, formulas, and addresses. Worksheet images and fixed-layout exports use the same text placement.

  从对齐菜单将文字跨列居中。各单元格可以独立编辑，XLSX 保留原生对齐、公式及地址。工作表图片和固定版式导出沿用跨列文字位置。

- Group and ungroup worksheet shapes, connectors and floating pictures from the grid or in an AI edit. A group moves and changes drawing order as one unit, and supported groups remain editable after saving and reopening XLSX.

  可在网格中或通过 AI 修改，将工作表形状、连接线和浮动图片组合或解除组合。组合可以整体移动和调整层级，支持的组合保存为 XLSX 后仍可编辑。

- Change worksheet drawing layers from the contextual toolbar or grid menu. The workbench and AI use the same undoable command, and XLSX preserves the order of shapes, pictures, connectors and charts.

  从绘图工具栏或右键菜单调整工作表对象层级。工作台与 AI 共用可撤销的命令，XLSX 保留形状、图片、连接线和图表的前后顺序。

- The worksheet alignment menu adds Fill, Justify, and Distributed alignment. Fill repeats the formatted display within the cell width while retaining editable values and formulas. XLSX preserves native Fill alignment, and worksheet image and fixed-layout exports retain its appearance.

  工作表的对齐菜单新增填充对齐、两端对齐和分散对齐。填充对齐按格宽重复显示格式化结果，并保留可编辑的格值和公式。XLSX 保留原生填充对齐，导出图片及固定版式沿用其外观。

- Insert and edit worksheet flowcharts with the shared Flow Editor. Each save publishes a single collaborative change, and XLSX stores an ordinary PNG alongside the source QuireKit reopens for editing.

  工作表支持用共享流程图编辑器插入、修改流程图。每次保存作为一笔协作修改提交，XLSX 同时保存可通用显示的 PNG 和 QuireKit 可重新编辑的图源。

- Create and reopen editable worksheet mind maps from the Drawings menu. Mind maps and flowcharts use the same workbook history, collaboration, and portable XLSX image storage.

  在工作表的绘图菜单创建和继续编辑思维导图。思维导图与流程图共用工作簿历史、协作和 XLSX 图片存储。

- Set horizontal and vertical print centering independently in the sheet editor or through AI review. Save both settings in native XLSX and use them in page previews, PDF and OFD.

  打印设置支持独立开启水平和垂直居中。工作台与 AI 审阅使用同一工作簿命令，原生 XLSX 保存设置，分页预览、PDF 和 OFD 按各页应用。

- Create editable XY scatter charts with independent series ranges, numeric axes, and five line and marker styles. Charts update with source data and support undo, AI review, room synchronization, and native XLSX round trips.

  创建可编辑的 XY 散点图，每个系列可指定独立范围，两个数值轴可设置上下界，支持五种连线和标记样式。图表随源数据更新，并支持撤销、AI 审阅、房间同步及原生 XLSX 保存重开。

- Choose, customize, and clear worksheet tab colors from the tab menu. Tab colors support undo, room synchronization, AI approval, and native XLSX round trips.

  在工作表标签菜单选择、自定义和清除标签颜色。设色支持撤销、房间同步、AI 审批和原生 XLSX 保存重开。

- Add vertical justify and distributed alignment to worksheets. Both modes preserve the original values and formulas, follow the current row height in the grid and fixed-layout exports, and round-trip as native XLSX styles.

  工作表支持垂直两端对齐和垂直分散对齐。网格与固定版式导出随当前行高排布文字，保留原格值和公式，两种样式均可在 XLSX 中原生保存和重开。

- Display native XLSX drawing groups in the worksheet and fixed-layout exports. Keep nested transforms and drawing order, including artwork that extends beyond its group frame, and retain the original workbook for download.

  在工作表及固定版式导出中显示原生 XLSX 绘图组合，保留嵌套变换、叠放顺序及超出组框的内容，并提供原工作簿下载。

## 0.3.0

### Patch Changes

- Create and edit native combination charts with individual column, line, or area series, primary and secondary value axes, and percentage ticks. Keep the chart settings through workbook review, undo, room synchronization, and XLSX round-trips.

  创建和编辑原生组合图，为各系列选择柱形、折线或面积及主次轴，并设置刻度范围和百分比格式。工作簿审阅、撤销、协作同步与 XLSX 重开沿用同一套配置。

- Add cell comments with replies, resolution and author permissions. Keep comments with their cells through structural edits, room history, and XLSX saves. Comment writes from the workbook assistant require approval.

  新增可回复和解决的单元格评论，并按作者及房间权限管理。评论随单元格结构调整、协作记录和 XLSX 保存同步保留。表格助手发表或修改评论需要审核。

- Keep the original XLSX bytes independent of Node Buffer inputs and returned downloads, including read-only workbooks.

  接收 Node Buffer 时独立保留 XLSX 原件。修改传入缓冲区或一次下载的内容不会影响后续原件下载，包括只读工作簿。

- Insert copied rows or columns from the heading menu, including between sheets in the same workbook. A single workbook operation adjusts formulas, retains styles and dimensions, and supports undo, collaboration, AI review, and XLSX round trips.

  支持从行列标菜单插入复制的整行或整列，也可在同一工作簿的不同工作表之间使用。公式、样式和尺寸由同一次工作簿操作处理，支持撤销、共编、AI 审阅和 XLSX 保存重开。

- Use ranges on other worksheets, defined names, and dynamic array results as dropdown sources. Live options follow source edits and collaboration updates. The workbench and workbook AI share validation, approval, undo, and native XLSX round trips.

  下拉列表支持同簿跨表区域、定义名称和动态数组结果。选项随来源调整和多人编辑更新。工作台与工作簿 AI 共用校验、审阅、撤销及原生 XLSX 往返。

- Create dashboard sheets with live metrics, grouped charts, and notes. Configure their sources and layout, review the same workbook commands in the assistant, and retain dashboard settings when reopening XLSX files in QuireKit. Export the full dashboard as PNG or PDF, or copy it as an image.

  在工作簿内创建仪表盘，添加随来源更新的统计卡、分组图表和文本。可配置来源和布局，在助手中审阅同一组工作簿命令，并在 QuireKit 重开 XLSX 时恢复配置。支持导出整张仪表盘为 PNG、PDF 或复制为图片。

- Pick a range from a local XLSX to create a workbook link. Refresh or change the source from another selected file, with shared recalculation, undo, and native XLSX export.

  从本地 XLSX 框选区域创建跨工作簿引用。可重新选择来源文件以更新或更换引用，并在协作、撤销及原生 XLSX 导出时保留引用和计算结果。

- Preserve authored chart backgrounds and outlines in XLSX previews and exports. Render manual pie and doughnut placement, rotation, and slice paint so worksheet cells can show through transparent charts.

  XLSX 预览和导出保留原生图表填充与边线。饼图和环形图按手工绘图区、起始角和扇区样式绘制，透明区域可显示下方单元格。

- Preview native XLSX combination charts on their authored axes and retain each series’ source range. Respect fixed chart anchors, percentage ticks, and partial chart coverage in worksheet image and PDF exports.

  XLSX 组合图预览沿用原生坐标轴及各系列的数据范围。网格、图片和 PDF 支持固定位置的图框、百分比刻度与选区内的图表裁剪。

- Mount a real browser worksheet over the workbook session, keep native cell edits in canonical history, and open and save the supported XLSX cell and formula subset through a shared package writer.

  浏览器工作表接入工作簿会话，格内输入与 AI 修改共用历史。XLSX 支持的单元格和公式通过同一包写出路径完成打开与保存。

- Apply, clear and reapply filters on native Excel tables from the workbench or assistant. Table filters keep independent row visibility, recalculate subtotals and persist through room replay, undo and XLSX reopen.

  支持在工作台或 AI 助手中应用、清除和重新应用原生 Excel 表格筛选。各表独立记录筛选隐藏行并重算分类汇总，支持协作同步、撤销及 XLSX 重开。

- Add a column menu button, clearer type and filter icons, and a compact filter and date layout. Tab through dropdown option inputs in order. Choose a checkbox state in an empty cell without filling the column. Save and reapply independent structured table and table filter sort criteria through the workbench or AI.

  在活动列增加菜单按钮，完善列类型和筛选图标，收紧筛选和日期浮层的间距。下拉选项可按输入顺序使用 Tab。复选框列的空格可以逐格选择状态。结构化表及其筛选区域可分别保存排序条件，并在工作台或通过 AI 重新应用。

- Show editable totals rows on native tables and choose per-column subtotals from the grid. The workbench and AI share the workbook command, with history, room synchronization and native XLSX round-tripping for remembered formulas and labels.

  支持在原生表显示可编辑的汇总行，并在格内选择各列统计方式。工作台和 AI 共用工作簿命令，支持历史、房间同步和原生 XLSX 重开，保留关闭汇总行前的公式与标签。

- Calculate native external workbook references from the values stored in an XLSX file. The formula ribbon shows its source directory, and saving retains the original link parts and formulas.

  原生 XLSX 的跨工作簿引用可使用文件内保存的值计算。公式区可查看来源目录，另存保留原有引用部件和公式。

- Avoid moving already ordered rows and cells while saving large XLSX worksheets.

  保存大型 XLSX 工作表时，按实际行列顺序调整 XML 节点，减少重复写回。

- Save multi-key personal sorting alongside filters in named worksheet views. Readers can switch independently, and the criteria survive XLSX export and reopening. AI edits use the same reversible workbook command and show the order of sort keys for review.

  命名工作表视图可同时保存筛选和多级个人排序。查看者可独立切换，排序规则随 XLSX 保存及重开。AI 使用同一个可撤销命令，审阅时显示排序键的顺序。

- Add native calculated fields to PivotTables. Field formulas use group totals, can reference other calculated fields, and share validation, review, undo, and XLSX round trips with the workbench and assistant.

  数据透视表支持原生计算字段。公式在分组汇总后计算，可引用其他计算字段，经同一工作簿命令校验、审阅、撤销和保存重开。

- Group PivotTable dates by days and clock components, or summarize consecutive dates in fixed multi-day intervals. The workbench and AI share the same settings, review, and undo. Native XLSX retains grouping and exact date-time boundaries.

  数据透视表支持按日、小时、分、秒，以及固定天数分组。工作台和 AI 共用分组、审阅和撤销流程，原生 XLSX 保留分组及日期时间边界。

- Group times of day in PivotTables by hours, minutes, or seconds with optional clock bounds. Keep the original serials and native XLSX groups, and allow the assistant to propose the same edits for review.

  数据透视表支持按小时、分和秒统计纯时间，并可指定起止时刻。保留原有序列值和 XLSX 原生分组，助手可通过同一命令提交修改供审阅。

- Group selected PivotTable members under custom names and switch between group totals and member details. Preserve discrete group membership in native XLSX and use the shared workbook command for AI review and undo.

  数据透视表支持为选中的成员建立命名分组，并切换组汇总和成员明细。原生 XLSX 保留分组，人工与 AI 共用工作簿命令、审阅和撤销。

- Group PivotTable dates by year, quarter, and month with automatic or fixed date bounds. Preserve editable native groups in XLSX and include grouping in AI review, refresh, and undo.

  数据透视表支持按年、季度和月分组，日期范围可自动确定或手动设置。XLSX 保留可编辑的原生分组，人工与 AI 共用审阅、刷新和撤销。

- Filter PivotTable row and column fields by member or caption and sort them by caption from the report headings. Save the settings in native XLSX and use the same workbook command and review flow for AI edits.

  透视表行列标题支持成员筛选、标签条件与标签升降序。设置随原生 XLSX 保存，助手与工作台共用工作簿命令和审阅流程。

- Expand or collapse PivotTable groups on rows and columns. Preserve grouped totals, saved source records, button visibility, and independent field item states in native XLSX files.

  支持展开和折叠透视表的行列分组。汇总、缓存记录、按钮显示设置及各字段成员的展开状态可随原生 XLSX 保存重开。

- Combine named PivotTable groups into higher grouping levels. Keep level-specific filters and expanded items, undo changes, and reopen native XLSX files with the hierarchy intact.

  支持把数据透视表已有的自定义组组合为上一级。各层的筛选和展开状态可随原生 XLSX 保存和重开，分组修改可以撤销。

- Group PivotTable row and column fields into numeric intervals with a positive step and automatic or fixed bounds. Preserve native XLSX groups and include their settings in AI review, refresh, and undo.

  数据透视表的行列字段支持数值区间分组，可设置正步长与自动或手动起止。XLSX 保留原生分组，人工与 AI 共用设置、刷新和撤销。

- Support tabular, outline, and compact PivotTable reports with repeated labels and native XLSX round trips. Compact labels keep their typed values and carry indentation through grid formatting, clipboard formatting, and output.

  数据透视表支持表格、大纲、压缩形式和标签重复，布局可随原生 XLSX 保存重开。压缩标签保留原有数据类型，缩进随网格样式、格式粘贴和导出呈现。

- Add blank rows after PivotTable groups and independent display settings for empty and error values. Preserve the settings in native XLSX files and include them in workbook edit review.

  支持在透视表分组后插入空行，分别设置空值和错误值的替换。设置可随原生 XLSX 保存重开，也可在工作簿修改审阅中核对。

- Open the cached records behind a PivotTable result as a new worksheet with an editable table. Double-click a value, use the context menu, or ask the workbook assistant. Preserve the detail option in XLSX and undo the new worksheet in one step.

  数据透视表支持双击数值、右键或通过工作簿助手将汇总对应的缓存记录展开为可编辑表格。XLSX 保存明细开关，新建明细表可以一次撤销。

- PivotTable measures can show percentages of row, column, grand or parent totals and calculate an index. The workbench and assistant keep the display setting, numeric results, and native spreadsheet errors together in the same reviewable edit and XLSX round trip.

  数据透视表支持行、列、总计和父级占比及指数。工作台和助手通过同一次可审阅的工作簿编辑保存设置、数值和原生错误，支持撤销与 XLSX 往返。

- Filter and sort PivotTable headings by a selected value summary. Rank groups by item count, cumulative percentage, or cumulative amount. Preserve the conditions and evaluation order in native XLSX and review the same changes in the workbook assistant.

  数据透视表行列标题支持按所选值项筛选和排序。排名可使用项数、累计百分比或累计求和。原生 XLSX 保留条件和执行顺序，工作台和工作簿助手采用同一命令与审阅流程。

- Place PivotTable values on rows or columns and order them among the grouping fields. Preserve the placement in shared edits, AI reviews, undo, and native XLSX files.

  数据透视表支持将「数值」放在行区或列区，并调整它在分组字段之间的位置。协作编辑、AI 审阅、撤销及原生 XLSX 文件均保留该位置。

- Keep saved WPS AI formula results readable and usable in local calculations, collaboration, and XLSX export. Identify the origin of those results in the formula bar and workbook assistant.

  保留 WPS AI 公式的已保存结果，支持本地计算引用、协作和 XLSX 导出。公式栏与工作簿助手都会标明结果来源。

- Sort worksheet records by a custom sequence and choose pinyin or Chinese stroke order. Save the criteria as native XLSX sort state, then reopen and reapply them through the editor or the shared AI commands.

  工作表可按自定义序列、拼音或中文笔画排序。排序条件以原生 XLSX 字段保存，重开后可从界面或 AI 共用命令重新应用。

- Format selected characters within one spreadsheet cell from the formula bar or the in-cell editor. Use `formatCellText` through the existing workbook commands, with character formats retained through undo, XLSX import and export. Stored text opens without a synthetic apostrophe.

  支持在公式栏或单元格内为所选字符设置格式，也可通过现有工作簿命令 `formatCellText` 修改。字符格式随撤销及 XLSX 导入导出保留。双击编辑直接显示已保存的文本。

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

- Apply cell formatting through the workbook command and history. Render and save native XLSX styles for values, formulas and blank cells. The shared AI tools can inspect and review formatting.

  通过工作簿命令与历史设置单元格格式。值、公式及空白格的样式随网格显示和原生 XLSX 保存。中央 AI 工具可读取和审阅格式。

- Support authored web, email, and worksheet links from the workbook editor and SDK. Keep link targets independent of the original cell values, preserve links through typed clipboard transfers and collaboration, and import and export native XLSX hyperlinks.

  支持在工作台和 SDK 中编辑网页、邮件及工作簿内部链接。链接目标可独立于格值调整，随工作簿剪贴板及共编同步，并按原生格式导入和导出 XLSX。

- Support local PNG and JPEG cell values and sparse image columns. Share media through workbook history and collaboration, reuse image references in the workbook SDK, and save supported pictures as native XLSX values. Preserve changes to styled characters when saving an existing XLSX.

  支持 PNG、JPEG 格内图片值和稀疏图片列。图片媒体可随工作簿历史及共编同步，工作簿 SDK 可复用已有资源，支持的图片写入原生 XLSX。保存已有 XLSX 时保留局部字符样式修改。

- Resolve embedded Excel and WPS cell images from local XLSX media. Display PNG and JPEG images in their cells with viewport-driven thumbnail decoding and retain the original read-only file.

  读取 XLSX 原件中的 Excel 格内图片和 WPS DISPIMG。本地 PNG、JPEG 在其单元格内按视口解码和显示，支持只读查看及原件下载。

- Select imported worksheet charts as drawing objects and highlight their resolved worksheet data ranges.

  按工作表对象选中导入的图表并突出显示对应的数据区域。

- Insert Boolean checkboxes in selected cells or configure them from a column's starting row, with undo, XLSX round-tripping, collaboration, and AI review.

  支持在选区插入布尔复选框，或从列标右键指定复选框的开始行，并接入撤销、XLSX 保存重开、协作及 AI 审阅。

- Sort visible records by cell fill, font color or no fill from filter headers and the Data dialog. Native tables keep their headings, totals and filters. Sorting updates the mounted grid and saves the reordered records to XLSX.

  表头筛选和数据页支持按填充色、字体色与无填充排列可见记录，原生表保留表头、汇总行及筛选。网格就地更新，XLSX 保存调整后的记录顺序。

- Use colors from supported conditional formatting rules in filter palettes, row sorting, personal filters, and AI workbook reads. Preserve the applied row visibility and conditional rules through XLSX round trips.

  颜色筛选、行排序、个人筛选和 AI 读表支持已映射的条件格式颜色。XLSX 保存重开保留条件规则和上次应用后的行可见性。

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

- Support ordered multi-selection and colored labels in worksheet dropdown lists. Preserve the settings through undo, collaboration, and XLSX reopen, and show both options in AI edit review.

  支持依点击顺序录入的下拉多选和带颜色的选项标签。设置随撤销、协作和 XLSX 重开保留，并在 AI 审阅中展示。

- Calculate dynamic array formulas as a single authored cell with derived results. Publish the same array and dependent values through the grid, collaboration, history and native XLSX. AI can inspect derived values in a private draft and review the affected ranges before publishing.

  支持在单个源单元格输入动态数组公式，让网格、协作、撤销和 XLSX 共用同一轮数组及依赖结果。AI 可读取草稿中的派生值，并在审批前展示受影响的范围。

- Insert local PNG and JPEG pictures above worksheet cells, then drag, resize, or delete them. Save supported pictures as native XLSX drawings and review picture edits made by the AI assistant with the same workbook history and permissions.

  支持在工作表上插入本地 PNG 与 JPEG 浮动图片，并拖动、缩放或删除。支持的图片以原生 XLSX 绘图保存。助手修改图片可按工作簿权限审阅，也可撤销和重做。

- Insert worksheet shapes and multiline text boxes, then edit, move, resize, or delete them. Supported drawings save as native XLSX and export as vectors in PDF. The assistant uses the same workbook commands, approvals, and undo history.

  支持插入工作表形状和多行文本框，并编辑、移动、缩放或删除。支持的绘图以原生 XLSX 保存，并以向量输出到 PDF。助手与手工操作共用工作簿命令、审阅和撤销记录。

- Create and edit formula-based conditional formats in the sheet editor and through the workbook SDK. Rules update with calculated values, follow copied references, and round-trip through supported XLSX files.

  支持在工作台和工作簿 SDK 中创建与编辑自定义公式条件格式。规则随计算值更新，复制时平移相对引用，并可在受支持的 XLSX 中保存重开。

- Apply custom formula validation to a worksheet range with relative references. Validate typed, pasted, and AI-authored inputs against the same candidate workbook, and save rules in native XLSX.

  支持对工作表范围设置带相对引用的自定义公式校验。输入、粘贴和 AI 编辑根据同一候选工作簿校验，规则随原生 XLSX 保存。

- Resize rows and columns from their visible boundaries. Double-click or use the heading menu to fit displayed content, with workbook undo, collaboration, and XLSX round-tripping.

  支持拖动行列标边界调整尺寸，双击或从右键菜单按显示内容自动适合，并随工作簿撤销、协作及 XLSX 保存重开。

- Reduce memory retained after opening XLSX workbooks. An edited save reopens the original archive when it needs source parts. Unchanged downloads preserve the original bytes.

  减少打开 XLSX 工作簿后长期占用的内存。保存修改时按需重新展开原包。未改动的下载保留原始字节。

- Configure workbook iteration, its round limit, and convergence threshold through the native formula engine. The formula ribbon and assistant share a reversible workbook command. Collaboration synchronizes the settings, and XLSX saves them with the calculated formula caches.

  通过原生公式引擎设置迭代计算、最大次数及误差。公式区与 AI 共用可撤销的工作簿命令，协作同步设置，XLSX 保存选项及计算缓存。

- Insert or delete a selected rectangle from the cell context menu or Insert ribbon and shift its lanes. Preserve affected references, styles, rules and discussions through workbook history, collaboration and XLSX round trips.

  从单元格右键菜单或插入功能区局部插删，支持向下、右、上、左移动。受影响的引用、样式、规则和评论随工作簿历史、协作与 XLSX 保存重开恢复。

- Merge and split worksheet cells through reversible workbook commands. Keep formula references, editable anchors, explicit confirmation, grid projection, AI review, and native XLSX merge ranges consistent.

  通过可撤销的工作簿命令合并和拆分单元格。同步处理公式引用、格内编辑、覆盖确认、网格显示、AI 审阅及原生 XLSX 合并范围。

- Filter worksheet and native table rows by no fill or multiple cell colors. Shared and personal filters use the same color criteria, and the workbook assistant can prepare them for review. Read WPS web color selections and retain QuireKit selections on XLSX reopen.

  普通区域和原生表支持筛选无填充及多种单元格颜色。共享和个人筛选共用颜色条件，工作簿助手也可提交条件供审阅。读取 WPS 网页版保存的颜色筛选，QuireKit 重开 XLSX 时恢复完整选项。

- Create and edit range-bound worksheet charts through the shared workbook commands. Keep chart placement, data sources, formula values, AI review, and undo consistent when saving and reopening supported XLSX files.

  通过统一工作簿命令创建和编辑绑定单元格区域的图表。图表位置、数据源、公式值、AI 审阅及撤销使用同一套工作簿事务，受支持的图表可保存为原生 XLSX 并重新打开。

- Configure automatic or custom subtotals on the row and column fields of a native PivotTable. The workbench and assistant share the same undoable command, and ordinary XLSX layouts preserve their subtotals and cached results.

  原生数据透视表支持分别为行、列字段配置自动或自定义小计。工作台和助手共用可撤销的命令，普通 XLSX 保存后可恢复小计配置及缓存结果。

- Create and refresh worksheet-range PivotTables with ordered fields, report filters, and native XLSX output. The ribbon and central AI tools share undoable commands and collaborative publication.

  新增工作表区域的数据透视表，支持字段排序、报表筛选、刷新和原生 XLSX 保存。功能区与 AI 共用可撤销并支持协作同步的命令。

- Set a progress column from a chosen row, enter or paste percentages, and retain numeric values, data bars, and validation through XLSX round trips.

  可从指定行启用进度列，输入或粘贴百分比，保存和重开 XLSX 时保留比例数值、数据条与校验。

- Add one discussion to a selected worksheet range from the context menu or ribbon. Keep its full scope in comment navigation, collaboration, assistant review and XLSX round trips.

  支持从右键菜单和功能区为完整选区添加一条评论。定位、协作、助手审批及 XLSX 重开均使用完整评论范围。

- Recalculate the entire workbook or a single worksheet from the formula ribbon, the keyboard, or the assistant. The same calculated results are used for approval, undo, collaboration, and reopening a saved XLSX file.

  可从公式区、快捷键和 AI 重新计算整本工作簿或当前工作表。审批、撤销、协作和重新打开 XLSX 使用同一轮公式计算结果。

- Filter worksheet ranges and native tables by fifteen relative date presets. Share the applied dates and row visibility through the workbook, or apply a personal filter using the current device's calendar. Save the preset and its applied dates as native XLSX criteria.

  普通区域和原生表支持十五种相对日期筛选。共享筛选同步已应用的日期区间和可见行，个人筛选按本机日历计算。使用 XLSX 原生条件保存日期预设及已应用的区间。

- Save the source ranges and settings of generated merged worksheets. Refresh a saved merge with a preview of the cells it will replace or clear, and retain the configuration when reopening the XLSX.

  合并生成的工作表保存来源范围和设置。重新合并时可以预览将替换及清除的单元格，保存为 XLSX 后重新打开仍可使用原配置。

- Add editable row heights, column widths, and manual visibility with workbook history, XLSX round-tripping, collaboration, and AI review.

  支持设置行高与列宽、手工隐藏与恢复，并接入工作簿撤销、XLSX 保存重开、协作及 AI 审阅。

- Sort regular worksheet ranges by multiple keys and apply ordinary column filters through the shared workbook commands. Keep formulas, formatting, row visibility, and undo consistent across the grid, AI review, and supported native XLSX files.

  通过统一的工作簿命令对普通区域执行多键排序和列筛选。网格、AI 审阅和受支持的原生 XLSX 共用公式、样式、行可见性与撤销能力。

- Reference the live output of a dynamic array with A1# in formulas and defined names. Keep the references intact when editing worksheets, sharing changes, undoing an edit or saving to XLSX. Workbook AI can review the calculated result and identify formula-like literal text.

  公式和定义名称支持用 A1# 引用动态数组当前的结果区。引用随工作表编辑、协作、撤销和 XLSX 保存保留。工作簿 AI 可审阅计算结果，并识别看似公式的字面文本。

- Add native commands to split worksheet data by typed values and combine ranges by column position or title. Share previews and reviewed edits with the workbook AI tools. Export independent typed data copies, including ZIP archives of separate XLSX workbooks.

  新增按原始类型和值拆分工作表数据、按列位置或标题合并区域的原生命令。工作簿 AI 共用预览与审阅流程，数据副本可导出为独立 XLSX 或打包为 ZIP。

- Set email, website, mobile number, and resident ID column types. Preserve literal digits and prefixes, validate edits, and retain native links through XLSX round trips.

  支持设置电子邮箱、网址、手机号码和身份证号码列类型，校验输入并保留号码的完整字符、前缀及 XLSX 原生链接。

- Add, duplicate, rename, reorder, and delete worksheets through one reversible workbook command catalog. Maintain local formula references, the active grid selection, and supported native XLSX parts, and review worksheet changes through the shared AI tools.

  工作簿的统一可撤销命令支持新建、复制、重命名、调序和删除工作表，维护本地公式引用、网格选区与受支持的原生 XLSX 部件，并通过中央 AI 工具审阅工作表变更。

- Save worksheet zoom, gridlines, row and column headings, and leading frozen panes through the shared workbook command. Keep these settings consistent in the grid, AI review, undo, and supported XLSX files.

  通过统一工作簿命令保存工作表缩放、网格线、行列标和冻结窗格。网格、AI 审阅、撤销和受支持的 XLSX 使用同一套设置。

- Filter worksheet lists by criteria ranges, remove duplicate records, or copy matches with an exact destination preview. Preserve independent manual hiding across XLSX reopen. The assistant can preview and approve filtering and copying together using recalculated workbook results.

  工作表可按条件区域筛选、保留不重复记录，或预览实际写入范围后复制结果。XLSX 重开保留独立的手工隐藏。助手可以基于工作簿重算结果预览筛选与复制，并在一次审批中提交。

- Move entire rows or columns by dragging the selection border or entering a destination in the heading menu. Preserve formulas, styles, dimensions, and undo through the workbook transaction, including AI review, shared editing, and XLSX round trips.

  支持拖动选区边缘移动整行或整列，也可从行列标菜单输入目标。公式、样式、尺寸和撤销由同一工作簿事务维护，适用于 AI 审阅、协作编辑及 XLSX 保存重开。

- Filter ordinary worksheet ranges by year, month, day, or numeric rank. Preserve ties, review and undo the filter, and reopen the same criteria as native XLSX filters.

  普通工作表区域支持按年、月、日分组和按数值排名筛选。保留并列记录，支持审阅与撤销，可按原生 XLSX 筛选条件保存和重开。

- Filter a worksheet column by a fill or font color. Use the same workbook command for local and AI edits, and preserve the applied row visibility and native color criteria on XLSX reopen.

  支持按填充色或字体色筛选工作表。手工和 AI 共用工作簿命令，XLSX 保存重开保留原生颜色条件和已应用的行可见性。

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

- Rotate worksheet shapes, text boxes and floating pictures around their centers. Preserve the angle in workbook history, collaboration, XLSX and visual exports, and expose it to the assistant through the same workbook commands.

  支持形状、文本框和浮动图片绕中心旋转。工作簿历史、协作、XLSX 和视觉导出保留角度，助手通过相同的工作簿命令读写角度。

- Include records after blank rows in an ordinary worksheet filter and extend its range as data is entered. Keep the current filter criteria and hidden rows until the filter is reapplied. Save the setting in XLSX and let the workbook assistant propose the same change for review.

  普通筛选可以纳入空行后面的记录，随录入扩展范围，并在重新应用前保留现有条件和隐藏行。XLSX 保存跟随设置，工作簿助手也可提交同样的变更供审阅。

- Sort column records from left to right by one or more worksheet rows. The Data dialog and AI share the same command, with color keys, relative formulas, preserved hidden columns, undo, collaboration, and XLSX round trips.

  普通区域可按一个或多个工作表行从左到右排序。数据对话框和 AI 共用工作簿命令，支持颜色、相对公式、隐列原位保留、撤销、协作和 XLSX 保存重开。

- Filter records by one or more displayed conditional icons, including cells without an icon. Use the same icons for quick or multilevel sorting, workbook tools, and native XLSX round trips.

  支持按一个或多个条件格式图标筛选记录，也可筛选无图标的单元格。表头快速排序、多级排序、AI 工具和 XLSX 保存重开使用同一图标身份。

- Let cell hyperlinks target workbook and worksheet defined names and preserve them as native XLSX destinations. The worksheet ribbon also inserts symbols into the active cell draft at the caret or character selection.

  单元格链接可指向工作簿和工作表的定义名称，并按原生 XLSX 目标保存。工作表的插入功能区可从符号面板向当前草稿的光标或字符选区插入符号。

- Save named worksheet filter views for ordinary ranges and native tables. Workbook readers can open these views independently, while authorized editors and assistants share the same reversible commands. Preserve the definitions in XLSX.

  支持为普通筛选区域和原生表保存命名工作表视图。成员可各自切换，拥有权限的编辑者和 AI 共用可撤销命令。命名定义随 XLSX 保存和重开。

- Edit worksheet page breaks, headers, footers, and starting page numbers from print settings or through the workbook assistant. Keep them across XLSX saves and use the same pagination in preview and PDF.

  通过打印设置或工作簿助手编辑手工分页符、页眉页脚和起始页码。XLSX 保存时保留这些配置，预览和 PDF 共用同一份分页结果。

- Save worksheet print areas, repeated titles, and physical page settings in XLSX. Use the saved layout for PDF preview and export, with shared undoable commands for the workbench and assistant.

  将工作表的打印区域、重复标题和页面参数保存到 XLSX。PDF 预览与导出可使用已保存的设置，工作台与助手共用支持撤销的命令。

- Support relative and mixed range references in worksheet dropdowns across editing, validation, row copies, collaboration and native XLSX.

  工作表下拉列表支持相对和混合引用。同一规则按目标格解析选项，支持录入校验、复制行列、协作及原生 XLSX 往返。

- Save ordinary worksheet and AutoFilter sort criteria in XLSX files. Reopen, edit or reapply the saved criteria through the workbench or AI using the same undoable workbook commands. Shared workbooks synchronize criteria along with record changes.

  在 XLSX 中保存普通工作表和筛选区域的排序条件。重开后可在工作台修改或重新应用，AI 使用同一组可撤销的工作簿命令。协作会话同步排序条件和记录的变化。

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

- Add XLSX copy optimization that re-encodes the package and removes provably redundant blank cells, duplicate cell formats, and static conditional rules. Return the actual byte savings without modifying the source archive.

  新增 XLSX 副本瘦身，重新压缩原生文件包，并清理可验证等价的空单元格、重复样式和静态条件规则。返回实际节省的体积，保留源文件。

- Preview embedded floating PNG and JPEG images at their native XLSX anchors and include them in image and PDF exports. Preserve the original package for download.

  在原生 XLSX 锚点预览嵌入式 PNG 和 JPEG 浮动图片，并将图片包含在图像和 PDF 导出中。保留可原样下载的源文件。

- Open XLSX files with supported native ISO dates for editing and read date-valued formula caches using the workbook's calendar.

  支持编辑含可解析原生 ISO 日期的 XLSX 文件，并按工作簿日期系统读取日期型公式缓存。

- Use the browser's native XML parser for worksheet imports to reduce startup time and memory use. File write-back continues to use the original package parts.

  在浏览器中用原生 XML 解析器读取工作表，减少打开时间与内存占用。保存继续从原始文件部件写回。

- Open native XLSX shared formulas as editable cell formulas with the correct relative references. Preserve malformed groups and their cached values in the original file.

  打开 XLSX 原生共享公式时按单元格坐标展开相对引用，支持公式查看、重算与写回。异常分组及其缓存沿用原件保全。

- Reduce XLSX import allocations by letting the workbench reuse immutable source cell records and avoiding temporary child lists for single XML lookups. Release the authored checkpoint after the headless calculation model initializes.

  工作台打开 XLSX 时复用不可变的源单元格记录，查找单个 XML 子节点时省去临时列表。无界面计算模型完成初始化后释放输入检查点。

- Project native ISO date cells through the workbook's date system and expose the source workbook's initial visible worksheet.

  按工作簿日期系统读取原生 ISO 日期，并提供源文件的初始可见工作表。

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
