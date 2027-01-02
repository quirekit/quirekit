# @quirekit/workbook

## 0.5.4

## 0.5.3

## 0.5.2

## 0.5.1

## 0.5.0

## 0.4.0

### Patch Changes

- Large local workbooks now show progress while preparing the grid. You can cancel after calculation and keep the previous workbook, its unsaved edits and undo history. The browser only installs completed grid data from one revision.

  打开本地大表时，网格准备阶段会显示进度。计算结束后仍可取消打开，保留原工作簿、未保存的修改和撤销历史。浏览器只会安装同一修订下准备完整的网格数据。

- The browser can now yield between large batches while preparing the initial calculation for a local workbook. Row-wise formulas are checked across all worksheets before calculation begins. Hosts can opt into scheduled opening without enabling bulk numeric edits.

  本地大表首次计算时，工作台会分批读取输入，让浏览器有机会响应取消操作。按行计算会先核对所有工作表的公式依赖。宿主可以单独启用分批打开，不会因此开放批量数值修改。

- Desktop users can try editing existing values in large numeric XLSX sheets. Packed rows and targeted writes reduce the memory needed to open and save files. The editor checks whether the output can reopen before delivering it.

  桌面端可尝试编辑大型数值明细中的已有单元格。工作簿紧凑存储连续数值，按修改行写回，交付前检查保存结果的重开容量。

- Desktop users can add to or multiply up to one million numbers in a contiguous local range. The editor checks every value and write permission before publishing, supports cancellation, and undoes the entire adjustment in one step.

  桌面端可对本地连续区域中最多一百万个数值统一加上或乘以指定数字。编辑器在提交前核对全部数值和写入权限，执行期间可取消，完成后可一步撤销。

- Eligible large workbooks now calculate cross-sheet dependencies in a local browser worker. You can cancel during recalculation and keep your current file and undo history. Pasting plain text immediately after entering a cell waits for that edit to finish before checking the destination.

  符合条件的本地大表会在浏览器后台计算跨表引用。重算期间可以取消打开，保留当前文件和撤销历史。单格输入后立即粘贴纯文本，会等待这次输入提交后再检查目标区域。

- Desktop users can open large XLSX ledgers with same-row arithmetic and cross-sheet references in a local, cancellable calculation mode. Editing an input recalculates the affected rows, and saved copies include refreshed formula results.

  桌面端可在本地分批重算含同行算术及跨表引用的大型 XLSX 台账。打开时可查看进度和取消，改值后重算涉及的行，保存副本时写入新的公式结果。

- Cutting cells within a workbook now updates dropdown sources, validation formulas, conditional formatting and internal links that reference the moved cells. Row-specific options stay tied to their own data, and destination cells still enforce their input rules. Undo restores the data and references together.

  在同一工作簿中剪切单元格时，引用被移动区域的下拉选项、校验公式、条件格式和内部链接会同步更新。按行设置的选项仍对应各自的数据，目标格继续校验输入。一次撤销即可恢复数据和引用。

- Cut and paste within a workbook now moves fully selected comments and notes with the cells, including replies and resolution status. A conflicting destination leaves both discussions intact so you can retry elsewhere. AI reviews show the old and new discussion ranges before approval.

  在同一工作簿内剪切粘贴时，完整选中的评论和批注会随单元格移动，保留回复和解决状态。目标位置发生冲突时，两边的讨论都保留，可换个位置继续粘贴。AI 审阅会在批准前展示讨论的原位置和新位置。

- Cutting a complete named range or editable chart data series now keeps its references attached to the moved cells. Charts stay in place. Formulas moved between sheets retain their original local names. If a conflicting name would change a calculation, the editor preserves the source and lets you paste elsewhere.

  剪切完整的命名区域或可编辑图表的数据系列时，引用会随数据移动，图表留在原位。跨表移动公式时会保留原工作表的局部名称。遇到无法保留原计算含义的同名冲突时，编辑器保留源数据并提示用户换位置粘贴。

- Copying or cutting from a row or column heading stops at the last visible cell with content, preserving gaps within the data. Pasting on a heading writes one copy and leaves later cells intact. A warning tells you when the selection is too large to update the clipboard.

  通过行标或列标复制、剪切时，范围截至最后一个有内容的可见单元格，保留数据间的空格子。粘贴到行标或列标时只写入一份，保留后面的数据。选区过大时会提示系统剪贴板未更新。

- Undo and redo requested while an edit is pending now follow that edit. A rejected, cancelled or unchanged input, or a fill that returns to its original values and formatting, leaves earlier work intact. Local and shared workbooks also accept an optional revision for undo and redo so a delayed shortcut cannot reverse a newer host edit.

  编辑尚未完成时按下撤销或重做，操作会跟随这笔编辑。输入被拒绝、被取消、内容未变，或切换填充方式后恢复原值和格式时，先前的修改会保留。本地和协作工作簿的撤销与重做支持指定版本，避免延迟的快捷键撤销宿主刚提交的内容。

- In a personally sorted view, drag the fill handle or use the ribbon or keyboard to fill in the order you see. Formula references and write permissions follow the original records. Fill previews show the actual worksheet addresses. Changing the view invalidates a pending fill, and blank cells no longer display text from another record. Workbook integrations can pass explicit row offsets to `fillCells` with `visibleOnly`.

  在个人排序视图中，拖动填充柄、使用工具栏或快捷键都能按显示顺序填充。公式引用和写入权限以原记录为准，预览显示原表地址。切换视图后，待确认的填充会失效。修复了排序后空白格显示其他记录内容的问题。工作簿接口可在 `fillCells` 中搭配 `visibleOnly` 和 `rowOffsets` 指定行序。

- Undoing or redoing edits back to the last saved state now clears the unsaved indicator and the leave prompt. Changes made while saving, new edits after undo, pending drafts and recovered copies still receive protection.

  撤销或重做到上次保存的内容时，表格会清除未保存标记和离开提醒。保存期间的新修改、撤销后重新编辑的内容、待提交的草稿和未另存的恢复副本仍受保护。

- The formula bar and save dialog distinguish verified errors from results invalidated by a source edit. An unchanged imported forecast or language formula with a saved #N/A or #NAME? error no longer triggers a recalculation warning. Editing a source still triggers a warning even if the error stays #N/A.

  公式栏和保存窗口现在能区分文件中的原始错误与修改源数据后失效的结果。核对通过的预测和语言公式即使原来是 #N/A 或 #NAME?，也不会误报需要重算。修改源数据后，即使错误码仍是 #N/A，也会提示结果已失效。

- Sheets can open saved TRANSLATE and DETECTLANGUAGE results without contacting a translation service. Formulas that reference them use the original text until the source or language changes. The editor warns you before saving results that need recalculation.

  表格可直接读取文件中 TRANSLATE 和 DETECTLANGUAGE 的保存值，无需调用翻译服务。引用这些结果的公式会使用文件中的文本。当原文或语言参数改变时，受影响的结果会失效，保存前会提示需要重算的单元格。

- Find and replace now keeps multiple selected areas and follows the displayed order after a personal sort. Hidden cells are skipped by default. Including them shows their count before replacing. AI search uses only visible values in the chosen scope. The assistant can preview and replace text in a filtered or sorted selection, with the original cells checked again before approval.

  查找与替换保留多区域选区，按个人排序后的显示顺序定位，默认跳过隐藏单元格。主动包含隐藏项后，确认框会显示其中隐藏的格数。AI 查找仅使用指定范围内的可见显示值。助手支持在筛选或排序后的选区中预览和替换文字，批准时复核原表位置。

- Fill down with Ctrl+D or Command+D, use the ribbon, or drag the fill handle to copy into visible cells while preserving filtered, hidden and collapsed rows and columns. Series advance by visible steps and relative formulas follow the actual destination. The fill dialog previews the affected cells. One undo restores the entire fill. Workbook integrations can opt in with `fillCells.visibleOnly`.

  按 Ctrl+D 或 ⌘D、使用工具栏或拖动填充柄时，自动跳过筛选隐藏、手动隐藏和折叠的行列。序列按可见格递增，公式按实际位置调整相对引用。填充设置可预览实际范围，整次填充可一次撤销。使用工作簿接口时，可在 `fillCells` 参数中启用 `visibleOnly`。

- Copy and Format Painter now skip hidden rows and columns. Cut and ordinary paste stop before changing hidden cells. Choose Paste only to visible cells to fill the visible positions. If the browser blocks menu access to the clipboard, a paste prompt keeps your chosen action and destination. The assistant can preview and apply distinct values or formulas to a filtered or sorted selection in display order.

  复制和格式刷会跳过隐藏的行列。剪切和普通粘贴遇到隐藏位置时会停止，可通过「仅粘贴到可见单元格」写入可见位置。浏览器限制菜单读取剪贴板时，可在提示框中手动粘贴，保留原操作和目标。AI 助手能按筛选或排序后的显示顺序，预览并写入各格不同的值或公式。

- Clearing contents and applying cell formats now skip filtered, hidden and collapsed rows and columns. Number format and indent dialogs show how many visible cells will change and stop if the view changes. The assistant can preview and apply these edits to the visible selection, with localized format descriptions and one-step undo.

  清除内容和设置单元格格式会跳过筛选隐藏、手动隐藏及分组折叠的行列。数字格式与缩进弹窗会提示受影响的可见格数，视图变化后会停止应用。AI 助手也能按可见选区预览和执行这些操作，审批时按界面语言展示格式变化，提交后可一次撤销。

- Bulk number adjustments can be cancelled while the calculator reads the workbook, even after it has checked the entire selection. The editor reports that second phase separately and keeps earlier edits and undo history on cancellation.

  批量调整数值时，检查完选区后仍可在准备计算期间取消。编辑器单独显示这一阶段的读取进度，取消后保留先前编辑和撤销历史。

- If a workbook edit fails and the damaged calculation engine also fails to close, the workbook now still tries to restore formula results from the last confirmed revision.

  工作簿编辑失败时，即使旧计算引擎在清理时再次报错，工作簿也会继续尝试从最后确认的版本恢复公式结果。

- Sheets now displays saved FORECAST.ETS results when the referenced numbers can be checked, including references to other sheets. Changing an input invalidates the old result and warns you before saving. You can download the original local file or undo the edit to restore the saved values.

  表格现在会在引用的数值可核对时显示文件保存的 FORECAST.ETS 系列预测结果，支持跨表引用。修改源数据后，旧预测值会失效，保存前会提示受影响的单元格。可以下载本地原件，也可以撤销修改来恢复原值。

- Workbooks with nested MAP and LAMBDA formulas can be reopened and recalculated after saving. Editing an unrelated header also preserves saved Excel forecast results and their dependents when the same-sheet inputs can be verified as unchanged.

  包含 MAP 嵌套 LAMBDA 公式的工作簿可以在保存后重新打开并继续计算。修改无关表头时，若能确认同表引用的输入未变，导出的 XLSX 会保留原有预测值和相应下游结果。

- The bulk number dialog can preview and paste up to one million tab-separated numbers over a matching, populated numeric range. You can cancel before the change takes effect or undo the entire replacement once. The original destination formats are preserved.

  「批量调整数值」现在可预览并粘贴最多 100 万个用制表符分隔的数字。目标必须是行列数一致的连续数值区域。生效前可取消，成功后可一次撤销，保留目标格式。

- Large workbooks with row-local formulas can now use parentheses, ROUND with a literal precision, and SUM over a single horizontal range. These formulas can refer to the same row on another worksheet. Edited rows recalculate before the workbook saves its formula results.

  大表分批重算现支持带括号的四则运算、指定位数的 ROUND 四舍五入，以及对单行连续区域使用 SUM 求和。可引用同一工作簿中其他工作表的同行数据。修改后按受影响的行重算，保存时写入最新公式结果。

- Large local workbooks with dynamic arrays can keep their background calculator through edits, undo and redo when every calculated value and array remains unchanged. History restores the recorded results if a new calculation differs.

  带动态数组的本地大表在全部公式和数组结果都未变化时，可在修改、撤销与重做期间继续使用后台计算器。再次计算出现差异时，仍按历史记录恢复原结果。

- Selection summaries keep standard spreadsheet errors in previews, generated sheets and independent XLSX files. AVERAGE reports the original range error. When manual recalculation is pending, Sheets asks you to recalculate before summarizing formulas or their spill results. Selections containing only literal values remain available.

  选区汇总在预览、生成结果表和下载独立 XLSX 时保留标准错误值，AVERAGE 会显示区域内的原始错误。手动计算模式下，汇总公式或溢出结果前会提示先完成待处理的重算。仅含普通数值或文本的选区仍可直接汇总。

- TypeScript consumers can import the types used by workbook split previews, skipped formula cells and forecast charts directly from `@quirekit/workbook`.

  TypeScript 项目可直接从 `@quirekit/workbook` 导入分列预览、跳过的公式单元格和预测图表对应的类型。

- Open and import local XLSX files up to 128 MiB, including larger image workbooks. The reader checks the expanded size, image data, populated cells and formulas across sheets before accepting a workbook. Oversized files are flagged before replacing current edits.

  本地打开和导入普通 XLSX 的文件上限提高至 128 MiB，支持包含更多图片的工作簿。读取时会检查解压体积、图片、各表的单元格和公式。选择超出文件大小限制的工作簿时，会在替换当前编辑前提示。

## 0.3.3

## 0.3.2

## 0.3.1

### Patch Changes

- Add dashboard background pictures that persist in XLSX and appear in PNG, PDF and clipboard exports. Apply them through the same undoable workbook command in the editor and AI review.

  仪表盘支持选择图片背景，保存到 XLSX 后可在 QuireKit 中恢复，PNG、PDF 和剪贴板图片使用同一背景。手工编辑与 AI 审阅共用可撤销的工作簿命令。

- Edit fixed-size floating pictures in native XLSX files. Pictures can move with their anchor cells and keep their size as row heights and column widths change. The drawing toolbar and workbook commands can switch between placement modes.

  支持编辑原生 XLSX 中的固定尺寸浮动图片。图片可跟随起点单元格移动，在行高和列宽变化时保持尺寸。绘图工具栏和工作簿命令均可切换定位方式。

- Import selected ranges from local XLSX files into new sheets in the current workbook. Review typed values, saved formula results and number formats before committing the import as one undoable edit.

  支持将多份本地 XLSX 的选定区域导入当前工作簿的新工作表。导入前可核对类型、已保存的公式结果和数字格式，整批可一次撤销。

- Go to the last used worksheet cell with Ctrl+End or extend the selection there with Ctrl+Shift+End. Both shortcuts and Go To Special include formatted blanks, including in imported XLSX workbooks.

  支持用 Ctrl+End 跳到工作表末格，用 Ctrl+Shift+End 将选区扩展到末格。快捷键和按条件定位都计入只有格式的空白格，并支持导入的 XLSX。

- Allow manual workbooks to recalculate before XLSX saves. Preserve the native save option and formula caches, and let the assistant configure the option through workbook review.

  手动计算模式支持保存 XLSX 前重新计算。保存原生选项与公式缓存，AI 可以通过工作簿审批设置此选项。

- Move whole worksheet rows and columns together with affected chart sources and drawing anchors. Live charts on other sheets keep their connection to the moved data, and linked connectors follow their shapes. The movement and related changes share one review, history entry, and XLSX result.

  移动工作表整行整列时同步调整受影响的图表来源和绘图锚点。跨表图表继续引用移动后的数据，绑定连接线跟随形状。移动及相关变化共用一次审阅、撤销和 XLSX 写回。

- Set, update, or clear native table calculated columns from table settings or the workbook assistant. Rules follow new rows and are preserved in XLSX, while individual overrides are kept by default.

  支持在表格设置和工作簿 AI 中创建、更新和移除原生计算列。公式可随新增数据行续填并保存到 XLSX，默认保留单格例外。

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

- Allow saved workbook merges to refresh with their sources. Review the affected output, keep source changes and generated cells in one undo step, and retain the setting when reopening XLSX files.

  支持工作簿内保存的合并结果随来源更新。可以审核受影响的结果范围，一次撤销恢复源数据和汇总，重开 XLSX 后继续使用自动更新。

- Generate forecasts with an optional seasonal cycle and prediction intervals. The workbook calculates editable formulas and chart series from the selected history. AI analysis presents the calculated result for review before writing it to the workbook.

  预测支持指定季节周期和预测区间。工作簿根据选定的历史数据生成可重算的公式和图表系列，AI 数据分析在写入前展示实际计算结果供审阅。

- Translate a visible text selection with a configured model. Review and copy the literal results, or write them back in one undoable workbook edit.

  用已配置的模型翻译选区中的可见文字。支持逐格核对和复制译文，也可以确认后一次写回并撤销。

- Preview duplicate records by comparison columns and highlight every matching row with a color for its group. The workbench and AI share the same undoable formatting command, and the fills persist in XLSX.

  按比较列预览重复记录，并使用组内一致的颜色高亮每条匹配行。工作台与 AI 共用可撤销的格式命令，填色随 XLSX 保存。

- Turn selected worksheet text into structured records with a configured model. Review the extracted table and insert it beside the source, replace the reviewed text, or create a new worksheet in one undoable edit.

  用已配置的模型从选区文字提取记录。核对表格后可插入原文右侧、替换原文或新建工作表，整笔操作可撤销。

- Save a named filter workflow, preview it on the current data, and download the matching records as a local XLSX. Reuse the workflow across workbooks by matching its filter heading.

  保存具名筛选流程，在当前数据上预览并下载匹配记录为本地 XLSX。打开其他工作簿后，按筛选列表头重新绑定并运行。

- Extend native tables when entering or pasting consecutive data rows immediately below them. Publish new records, the table range and updated structured references together for manual and reviewed AI edits, with undo and native XLSX export.

  在原生表尾连续录入或粘贴时扩展数据行。人工和 AI 审阅共用工作簿事务，同步更新记录、表范围和结构化引用，支持一次撤销与原生 XLSX 保存。

- Protect and unprotect an entire shared worksheet from its tab menu. Whole-worksheet protection follows the worksheet across row and column edits, including undo and redo. The command uses the room's existing protection grants and logs.

  从工作表标签菜单保护或解除整张共享工作表。整表保护随工作表保留，持续覆盖增删行列和撤销重做后的所有位置。操作沿用房间的区域保护权限和日志。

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

- Add reviewed smart wrapping for selected worksheet notes. Insert line breaks at exact phrases while preserving the original characters and rich text, then save and undo the text and wrap format together.

  为所选单元格中的说明文字提供可审阅的智能换行。按原文片段插入换行，保留字符和富文本，并将文本和换行格式一并保存和撤销。

- Choose, customize, and clear worksheet tab colors from the tab menu. Tab colors support undo, room synchronization, AI approval, and native XLSX round trips.

  在工作表标签菜单选择、自定义和清除标签颜色。设色支持撤销、房间同步、AI 审批和原生 XLSX 保存重开。

- Add vertical justify and distributed alignment to worksheets. Both modes preserve the original values and formulas, follow the current row height in the grid and fixed-layout exports, and round-trip as native XLSX styles.

  工作表支持垂直两端对齐和垂直分散对齐。网格与固定版式导出随当前行高排布文字，保留原格值和公式，两种样式均可在 XLSX 中原生保存和重开。

## 0.3.0

### Patch Changes

- Create and edit native combination charts with individual column, line, or area series, primary and secondary value axes, and percentage ticks. Keep the chart settings through workbook review, undo, room synchronization, and XLSX round-trips.

  创建和编辑原生组合图，为各系列选择柱形、折线或面积及主次轴，并设置刻度范围和百分比格式。工作簿审阅、撤销、协作同步与 XLSX 重开沿用同一套配置。

- Add cell comments with replies, resolution and author permissions. Keep comments with their cells through structural edits, room history, and XLSX saves. Comment writes from the workbook assistant require approval.

  新增可回复和解决的单元格评论，并按作者及房间权限管理。评论随单元格结构调整、协作记录和 XLSX 保存同步保留。表格助手发表或修改评论需要审核。

- Initialize unchecked values on hidden and filtered data rows when setting a checkbox column. The checkboxes appear when those rows are shown again.

  设置复选框列时，为隐藏和筛掉的已有数据行初始化未勾选值。恢复显示后即可看到复选框。

- Initialize checkbox columns from the configured start row through the last existing data row. Blank rows below that boundary keep their per-cell chooser, which uses QuireKit Checkbox styling.

  复选框列从设定的开始行到已有数据末行初始化为未勾选。后续空白行仍可逐格选择，选项复用 QuireKit Checkbox 样式。

- Use Checkbox theme colors in the grid. Pressing Space on a selection toggles existing checkboxes and keeps blank cells empty. On a single blank cell, Space opens the checkbox state chooser.

  网格沿用 Checkbox 主题颜色。选区内按空格只切换已有复选框，空白格继续留空。单个空白格按空格可打开复选状态选择器。

- Add worksheet and workbook find and replace with match options, cross-sheet result navigation, and a transactional replacement command that preserves text types and character formatting.

  新增工作表与工作簿的查找替换，支持匹配条件、跨表定位，以及保留文字类型和字符格式的替换事务。

- Insert copied rows or columns from the heading menu, including between sheets in the same workbook. A single workbook operation adjusts formulas, retains styles and dimensions, and supports undo, collaboration, AI review, and XLSX round trips.

  支持从行列标菜单插入复制的整行或整列，也可在同一工作簿的不同工作表之间使用。公式、样式和尺寸由同一次工作簿操作处理，支持撤销、共编、AI 审阅和 XLSX 保存重开。

- Calculate a prepared workbook edit in isolation so the assistant can read dependent cells or totals before submitting changes for approval.

  在隔离视图中计算工作簿候选。助手可以先读取受影响的单元格和汇总，再将正式修改交给用户审阅。

- Use ranges on other worksheets, defined names, and dynamic array results as dropdown sources. Live options follow source edits and collaboration updates. The workbench and workbook AI share validation, approval, undo, and native XLSX round trips.

  下拉列表支持同簿跨表区域、定义名称和动态数组结果。选项随来源调整和多人编辑更新。工作台与工作簿 AI 共用校验、审阅、撤销及原生 XLSX 往返。

- Create dashboard sheets with live metrics, grouped charts, and notes. Configure their sources and layout, review the same workbook commands in the assistant, and retain dashboard settings when reopening XLSX files in QuireKit. Export the full dashboard as PNG or PDF, or copy it as an image.

  在工作簿内创建仪表盘，添加随来源更新的统计卡、分组图表和文本。可配置来源和布局，在助手中审阅同一组工作簿命令，并在 QuireKit 重开 XLSX 时恢复配置。支持导出整张仪表盘为 PNG、PDF 或复制为图片。

- Pick a range from a local XLSX to create a workbook link. Refresh or change the source from another selected file, with shared recalculation, undo, and native XLSX export.

  从本地 XLSX 框选区域创建跨工作簿引用。可重新选择来源文件以更新或更换引用，并在协作、撤销及原生 XLSX 导出时保留引用和计算结果。

- Mount a real browser worksheet over the workbook session, keep native cell edits in canonical history, and open and save the supported XLSX cell and formula subset through a shared package writer.

  浏览器工作表接入工作簿会话，格内输入与 AI 修改共用历史。XLSX 支持的单元格和公式通过同一包写出路径完成打开与保存。

- Edit native table column headings through the grid, formula bar, clipboard, and workbook assistant. Structured references follow the renamed columns through undo, collaboration, and XLSX export.

  支持通过网格、公式栏、剪贴板和工作簿助手编辑原生表列标题。结构化引用跟随列名更新，并支持撤销、协作和 XLSX 导出。

- Apply, clear and reapply filters on native Excel tables from the workbench or assistant. Table filters keep independent row visibility, recalculate subtotals and persist through room replay, undo and XLSX reopen.

  支持在工作台或 AI 助手中应用、清除和重新应用原生 Excel 表格筛选。各表独立记录筛选隐藏行并重算分类汇总，支持协作同步、撤销及 XLSX 重开。

- Add a column menu button, clearer type and filter icons, and a compact filter and date layout. Tab through dropdown option inputs in order. Choose a checkbox state in an empty cell without filling the column. Save and reapply independent structured table and table filter sort criteria through the workbench or AI.

  在活动列增加菜单按钮，完善列类型和筛选图标，收紧筛选和日期浮层的间距。下拉选项可按输入顺序使用 Tab。复选框列的空格可以逐格选择状态。结构化表及其筛选区域可分别保存排序条件，并在工作台或通过 AI 重新应用。

- Show editable totals rows on native tables and choose per-column subtotals from the grid. The workbench and AI share the workbook command, with history, room synchronization and native XLSX round-tripping for remembered formulas and labels.

  支持在原生表显示可编辑的汇总行，并在格内选择各列统计方式。工作台和 AI 共用工作簿命令，支持历史、房间同步和原生 XLSX 重开，保留关闭汇总行前的公式与标签。

- Add a workbook journal that records calculated, authorized revisions before publication, with deterministic replica installs and conditional history. Supply a workbook room SDK, WebSocket gateway and fenced SQLite persistence adapter.

  新增工作簿的持久修订日志、精确回放与条件撤销，并提供工作簿房间 SDK、WebSocket 网关及带所有者校验的 SQLite 存储。

- Calculate native external workbook references from the values stored in an XLSX file. The formula ribbon shows its source directory, and saving retains the original link parts and formulas.

  原生 XLSX 的跨工作簿引用可使用文件内保存的值计算。公式区可查看来源目录，另存保留原有引用部件和公式。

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

- Create editable summary worksheets with native formulas and source links. Review calculated totals from the Data analysis panel, or export typed source values and formulas to a standalone XLSX file.

  创建包含原生公式和来源链接的可编辑汇总表。数据分析面板可审阅实际计算结果，也可从选区导出保留数据类型和汇总公式的独立 XLSX。

- Add named history, isolated XLSX previews and exports, and owner-only recovery of shared workbook versions. Restoring a version creates a new synchronized revision and preserves the previous version.

  共享工作簿新增历史版本的命名、独立 XLSX 预览和下载。所有者可将历史版本恢复为新的同步修订，恢复前的版本仍可查阅。

- Mark the selection when cutting cells and move their contents, formats, and supported formula references when pasted within the workbook. Cancel with Escape or undo the entire move at once.

  剪切时标记选区，同一工作簿内粘贴时再移动内容和格式，并更新受支持的公式引用。按 Esc 取消，或一步撤销整次移动。

- Recognize selected PNG or JPEG files with a configured vision model. Review the source and editable results, match existing headings or create a worksheet, and apply the import as one reversible workbook edit.

  使用已配置的视觉模型识别所选 PNG 或 JPEG。对照原图校对结果，可匹配现有表头或新建工作表，整批写入可一次撤销。

- Sort worksheet records by a custom sequence and choose pinyin or Chinese stroke order. Save the criteria as native XLSX sort state, then reopen and reapply them through the editor or the shared AI commands.

  工作表可按自定义序列、拼音或中文笔画排序。排序条件以原生 XLSX 字段保存，重开后可从界面或 AI 共用命令重新应用。

- Expand the table style gallery with twelve presets and reusable custom themes. Fit text in PDF and image exports, and download images for all visible worksheets as a ZIP.

  表格样式新增 12 套内置主题和可复用的自定义主题。PDF 和图片导出可适应文字，全部可见工作表的图片可打包下载。

- Format selected characters within one spreadsheet cell from the formula bar or the in-cell editor. Use `formatCellText` through the existing workbook commands, with character formats retained through undo, XLSX import and export. Stored text opens without a synthetic apostrophe.

  支持在公式栏或单元格内为所选字符设置格式，也可通过现有工作簿命令 `formatCellText` 修改。字符格式随撤销及 XLSX 导入导出保留。双击编辑直接显示已保存的文本。

- Add a headless workbook SDK with atomic cell edits, undo and redo, native range queries, and an optional Univer calculation adapter. The AI runtime exposes the workbook through the shared Document SDK's read, edit, and help tools.

  新增无界面工作簿 SDK，提供原子提交、撤销与重做、原生区域查询及可选的 Univer 计算适配器。AI runtime 通过 Document SDK 共用的读、写和帮助工具访问工作簿。

- Copy a worksheet selection into an independent XLSX with calculated and spilled values, ordinary styles, dimensions, merged cells, embedded cell images and valid hyperlinks.

  支持将工作表选区复制为独立 XLSX，保留计算及溢出结果、普通样式、行列尺寸、合并单元格、格内图片和可用链接。

- Create native Excel tables from a range, then rename or resize supported tables while keeping associated formulas in sync. The workbook editor and assistant share reviewable edits, undo, room replay, and native XLSX export.

  支持从选区创建原生 Excel 表格，重命名或调整支持的表格范围，并同步更新相关公式。工作台和助手共用可审阅的编辑、撤销、房间重放和 XLSX 原生导出。

- Convert a native table to a regular range while preserving cell content and appearance. Dependent formulas keep working, and the same workbook command supports review, undo, collaboration and XLSX export.

  支持将原生表转换为普通区域，保留格内数据和外观并更新依赖公式。工作台和 AI 共用工作簿命令，支持审阅、撤销、协作和 XLSX 导出。

- Use linked series labels when both label forms are supplied and report staged chart changes. An invalid first workbook edit can be corrected in the same AI request, so a batch can still create charts on multiple worksheets together.

  图表系列同时提供文字名称和标题单元格时，使用单元格中的动态名称。AI 工具回执会显示暂存图表数量，首次写入参数有误时可在同一轮修正后提交多工作表图表。

- Create and refresh AI worksheet formulas using a configured model. Review each formula and text result before applying a batch that supports undo, collaboration, and XLSX round trips.

  使用已配置的模型创建或刷新工作簿 AI 函数。确认公式与结果后批量写入，支持撤销、协作和 XLSX 往返。

- Let the workbook assistant read A1 ranges directly on the captured worksheet or an explicitly identified worksheet. Provide reusable workbook targets and concise model tool definitions while validating the full native schemas. Allow the assistant to correct invalid command parameters before staged edits are submitted for review.

  工作簿助手可在发问时捕获的工作表或明确指定的工作表上直接读取 A1 区域。返回可用于后续编辑的目标，模型工具按需获取完整参数，执行时校验原生参数。助手可在暂存编辑送审前修正错误的命令参数。

- Group and collapse worksheet rows and columns, with nested display levels, independent row visibility, history, collaboration and native XLSX outlines. The data ribbon, heading menus and AI tools use the same workbook commands.

  支持行列分组、嵌套折叠和分级显示，保留独立的行列隐藏状态，并接通撤销、协作和原生 XLSX 大纲。数据功能区、行列标题菜单和 AI 使用同一套工作簿命令。

- Insert and delete whole worksheet rows and columns in one reversible transaction. Relocate local formulas, authored styles, and native XLSX layout records. The workbook toolbar and shared AI commands use the same structural history.

  在一次可撤销的事务里插入和删除工作表整行整列，更新本地公式引用、单元格格式和原生 XLSX 版式。表格工具栏和中央 AI 命令共用结构历史。

- Extend English and Chinese weekday and month lists, Heavenly Stems, Earthly Branches, and numbered text with fixed prefixes and suffixes using the workbook fill command.

  工作簿填充命令支持循环续填中英文星期和月份、天干和地支，并支持带固定前后缀的文本编号。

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

- Use colors from supported conditional formatting rules in filter palettes, row sorting, personal filters, and AI workbook reads. Preserve the applied row visibility and conditional rules through XLSX round trips.

  颜色筛选、行排序、个人筛选和 AI 读表支持已映射的条件格式颜色。XLSX 保存重开保留条件规则和上次应用后的行可见性。

- Create and edit conditional data bars with numeric thresholds, signed colors, axis positions, and optional value labels. Review AI changes through the same workbook command. Keep supported rules editable after exporting and reopening XLSX.

  支持创建和编辑条件格式数据条，配置数值阈值、正负色、坐标轴和数值显示。AI 通过同一工作簿命令提交审阅。导出并重开 XLSX 后，仍可编辑已支持的规则。

- Add editable conditional formatting rules and duplicate-frequency reports. The workbook, grid, and AI tools share rule commands and history. XLSX files store native differential styles and charts.

  新增可编辑的条件格式规则与重复次数报表。工作簿、网格与 AI 工具共用命令和历史。XLSX 保存原生差异样式与图表。

- Add worksheet context menus, column validation controls, and a searchable formula library with parameter guidance. Persist known future function names in native XLSX formulas.

  新增单元格、行标和列标的右键操作、列类型设置，以及可搜索的函数库和公式参数提示。已知的未来函数以原生 XLSX 公式写出。

- Add typed workbook previews and commands for duplicate removal, text-to-columns, and numeric text conversion. Keep native formulas and styles on moved rows, require confirmation for populated split destinations, and preserve numeric text beyond Excel's precision.

  新增删除重复项、分列和文本转数值的工作簿预览和命令。移动行保留原生公式及样式，分列替换已有内容须确认，超出 Excel 精度的数字文本可保留。

- Add native worksheet data validation with typed dropdowns, input prompts, and explicit confirmation of advisory warnings. Rules share the workbook transaction, history, and AI command catalog and round-trip through supported XLSX files.

  新增原生工作表数据有效性、保留数据类型的格内下拉、输入提示及可确认的错误警告。规则与 AI 共用工作簿命令、事务和历史，并支持常规 XLSX 保存重开。

- Use compact default worksheet dimensions in the canvas and in new XLSX worksheets. Preserve imported dimensions and fit active-cell controls within their visible cell.

  压缩默认的工作表行高和列宽，画布与新建 XLSX 使用同一组尺寸。保留导入尺寸，使活动格内的控件适应可见格框。

- Add workbook and worksheet defined names for absolute ranges and constants. Names can be located, used in formulas, edited in one transaction, shared, and preserved in native XLSX files.

  新增工作簿和工作表的绝对区域名称与常量名称，支持定位、公式引用、事务编辑、协作及原生 XLSX 保存。

- Replace a dragged fill with example-based or reviewed model results. Preserve original destination content and keep the final result in a single undo action in local and shared workbooks.

  拖动填充后可按样例续填，或保留审阅后的模型结果。保留原有目标内容，本地和协作工作簿中的最终结果可一次撤销。

- Support ordered multi-selection and colored labels in worksheet dropdown lists. Preserve the settings through undo, collaboration, and XLSX reopen, and show both options in AI edit review.

  支持依点击顺序录入的下拉多选和带颜色的选项标签。设置随撤销、协作和 XLSX 重开保留，并在 AI 审阅中展示。

- Calculate dynamic array formulas as a single authored cell with derived results. Publish the same array and dependent values through the grid, collaboration, history and native XLSX. AI can inspect derived values in a private draft and review the affected ranges before publishing.

  支持在单个源单元格输入动态数组公式，让网格、协作、撤销和 XLSX 共用同一轮数组及依赖结果。AI 可读取草稿中的派生值，并在审批前展示受影响的范围。

- Choose a fill mode after dragging the fill handle. Switching modes restores the appropriate original destination values or styles and remains one undoable action in local and shared workbooks.

  拖动填充柄后可切换填充方式。切换时按所选方式恢复目标原有的值或样式，本地和共享工作簿均可一次撤销。

- Export applied filter results as visible rows, grouped worksheets, counts and shares, or a native count chart. Save results to new worksheets or download separate XLSX files. The workbook assistant uses the same preview and worksheet command.

  表头筛选可导出已应用的可见记录、分类记录、计数和占比，或附原生计数图表。结果可生成新工作表或下载独立 XLSX。工作簿助手使用同一预览和工作表命令。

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

- Extract fields from free-form worksheet text and verify the original row before writing typed values. Stage the exact checked split from its preview, with field names and dates visible in approval.

  AI 分列支持从自由文本中提取字段，逐行核对原文并写入有类型的单元格。可直接提交已验证的预览，审批显示列名和实际日期。

- Resize rows and columns from their visible boundaries. Double-click or use the heading menu to fit displayed content, with workbook undo, collaboration, and XLSX round-tripping.

  支持拖动行列标边界调整尺寸，双击或从右键菜单按显示内容自动适合，并随工作簿撤销、协作及 XLSX 保存重开。

- Configure workbook iteration, its round limit, and convergence threshold through the native formula engine. The formula ribbon and assistant share a reversible workbook command. Collaboration synchronizes the settings, and XLSX saves them with the calculated formula caches.

  通过原生公式引擎设置迭代计算、最大次数及误差。公式区与 AI 共用可撤销的工作簿命令，协作同步设置，XLSX 保存选项及计算缓存。

- Create editable linear forecasts from numeric periods or worksheet dates. Preview future values and regression metrics, review an AI proposal before publishing, and retain native formulas and an editable chart in XLSX.

  从数值期次或工作表日期生成可编辑的线性预测。可预览预测值和回归参数、审阅 AI 提案，并将原生公式和可编辑折线图保存到 XLSX。

- Insert or delete a selected rectangle from the cell context menu or Insert ribbon and shift its lanes. Preserve affected references, styles, rules and discussions through workbook history, collaboration and XLSX round trips.

  从单元格右键菜单或插入功能区局部插删，支持向下、右、上、左移动。受影响的引用、样式、规则和评论随工作簿历史、协作与 XLSX 保存重开恢复。

- Merge and split worksheet cells through reversible workbook commands. Keep formula references, editable anchors, explicit confirmation, grid projection, AI review, and native XLSX merge ranges consistent.

  通过可撤销的工作簿命令合并和拆分单元格。同步处理公式引用、格内编辑、覆盖确认、网格显示、AI 审阅及原生 XLSX 合并范围。

- Filter worksheet and native table rows by no fill or multiple cell colors. Shared and personal filters use the same color criteria, and the workbook assistant can prepare them for review. Read WPS web color selections and retain QuireKit selections on XLSX reopen.

  普通区域和原生表支持筛选无填充及多种单元格颜色。共享和个人筛选共用颜色条件，工作簿助手也可提交条件供审阅。读取 WPS 网页版保存的颜色筛选，QuireKit 重开 XLSX 时恢复完整选项。

- Create and edit range-bound worksheet charts through the shared workbook commands. Keep chart placement, data sources, formula values, AI review, and undo consistent when saving and reopening supported XLSX files.

  通过统一工作簿命令创建和编辑绑定单元格区域的图表。图表位置、数据源、公式值、AI 审阅及撤销使用同一套工作簿事务，受支持的图表可保存为原生 XLSX 并重新打开。

- Add worksheet number format settings, live previews, and per-cell decimal adjustments. Preserve values and formulas while formatting, and preserve literal input in Text-formatted cells.

  添加工作表数字格式设置、实时预览和逐格小数位调整。设置格式时保留原始值和公式，文本格式的单元格按字面录入。

- Review and highlight invalid mobile and citizen ID numbers. Extract a birth date, age, sex, or recorded administrative division into a native adjacent worksheet column with the same transactional commands in the workbench and AI. Preserve long identifiers and numeric text beyond Excel precision during entry and plain-text paste.

  预览并高亮错误手机号和身份证号码。可提取出生日期、周岁、性别或登记区划到相邻新列，工作台与 AI 共用可撤销的事务。键入或粘贴时保留长编号和超出 Excel 精度的数值文本。

- Apply personal or shared filters to worksheet ranges and native tables. Viewers can filter their own session, download its results and return to the current shared view. Filter changes reuse the mounted grid and preserve the logical scrolling position.

  普通区域和原生表支持个人或共享筛选。查看者可以筛选当前会话、下载结果并返回最新共享视图。更新筛选时复用已挂载的网格并保留逻辑滚动位置。

- Configure automatic or custom subtotals on the row and column fields of a native PivotTable. The workbench and assistant share the same undoable command, and ordinary XLSX layouts preserve their subtotals and cached results.

  原生数据透视表支持分别为行、列字段配置自动或自定义小计。工作台和助手共用可撤销的命令，普通 XLSX 保存后可恢复小计配置及缓存结果。

- Create and refresh worksheet-range PivotTables with ordered fields, report filters, and native XLSX output. The ribbon and central AI tools share undoable commands and collaborative publication.

  新增工作表区域的数据透视表，支持字段排序、报表筛选、刷新和原生 XLSX 保存。功能区与 AI 共用可撤销并支持协作同步的命令。

- Set a progress column from a chosen row, enter or paste percentages, and retain numeric values, data bars, and validation through XLSX round trips.

  可从指定行启用进度列，输入或粘贴百分比，保存和重开 XLSX 时保留比例数值、数据条与校验。

- Check English spelling offline or use a configured model to proofread Chinese and English worksheet text. Review exact replacements and apply them together as one reversible workbook edit while preserving surrounding character formatting.

  支持离线英文拼写检查，也可使用已配置的模型校对工作表中的中英文文本。逐项核对更正后整批写入，可一次撤销，并保留前后文字的字符样式。

- Preview and remove ordinary spaces from selected text, or store current formula results as typed values, including complete dynamic arrays. Workbook editing and AI review use the same commands.

  预览并删除选区文本中的普通空格，或将当前公式结果保存为原生类型的值，支持完整选中的动态数组。表格编辑和 AI 审阅共用工作簿命令。

- Add one discussion to a selected worksheet range from the context menu or ribbon. Keep its full scope in comment navigation, collaboration, assistant review and XLSX round trips.

  支持从右键菜单和功能区为完整选区添加一条评论。定位、协作、助手审批及 XLSX 重开均使用完整评论范围。

- Recalculate the entire workbook or a single worksheet from the formula ribbon, the keyboard, or the assistant. The same calculated results are used for approval, undo, collaboration, and reopening a saved XLSX file.

  可从公式区、快捷键和 AI 重新计算整本工作簿或当前工作表。审批、撤销、协作和重新打开 XLSX 使用同一轮公式计算结果。

- Add exact-key reconciliation for a primary table and a transaction ledger. Preview matches, duplicates, exceptions and currency totals. The workbook command generates two linked worksheets with portable formulas, source navigation and one approval and undo. Include a bounded list of visible worksheet identities in the assistant request context.

  新增主表与流水表的按键对账。可预览匹配、重复、异常与分币种汇总，生成带普通 Excel 公式和来源链接的两张工作表，并整笔审批和撤销。助手请求提供有限数量的可见工作表名称和身份。

- Filter worksheet ranges and native tables by fifteen relative date presets. Share the applied dates and row visibility through the workbook, or apply a personal filter using the current device's calendar. Save the preset and its applied dates as native XLSX criteria.

  普通区域和原生表支持十五种相对日期筛选。共享筛选同步已应用的日期区间和可见行，个人筛选按本机日历计算。使用 XLSX 原生条件保存日期预设及已应用的区间。

- Save the source ranges and settings of generated merged worksheets. Refresh a saved merge with a preview of the cells it will replace or clear, and retain the configuration when reopening the XLSX.

  合并生成的工作表保存来源范围和设置。重新合并时可以预览将替换及清除的单元格，保存为 XLSX 后重新打开仍可使用原配置。

- Stage multi-step workbook tasks on the room authority. The editing client can read private recalculated results between steps. The approved checkpoint publishes once and can be undone by its author.

  协作房间支持多步工作簿任务。发起者可在草稿内读取重算结果，房间只发布已批准的确切差异，原作者可一次撤销。

- Add editable row heights, column widths, and manual visibility with workbook history, XLSX round-tripping, collaboration, and AI review.

  支持设置行高与列宽、手工隐藏与恢复，并接入工作簿撤销、XLSX 保存重开、协作及 AI 审阅。

- Workbook-wide commands have an explicit `"workbook"` target in the toolbar, native edit API, collaboration, and AI. Iteration settings can be reviewed and applied without an active cell address.

  工具栏、工作簿 API、协作与 AI 使用显式 `"workbook"` 目标执行整簿命令。没有活动单元格时也可审阅并应用迭代设置。

- Show General alignment with a shared cell icon. Reflect the selection's horizontal and vertical alignment independently in the workbook ribbon, including ranges with mixed alignment.

  为常规对齐补充公共单元格图标。表格功能区分别显示选区的水平和垂直对齐状态，并识别各方向的混合设置。

- Add selective paste for values, formulas, formats, number formats, conditional formatting, transposition, and visible rows. Translate copied references and publish the input and format changes in one undoable workbook revision.

  补齐值、公式、格式、值和数字格式、条件格式、转置及可见行的选择性粘贴。复制公式按目标位置平移引用，输入和格式在同一次工作簿修订中提交与撤销。

- Let hosts share a SQLite connection for room creation, distinguish authorization withdrawal from reconnectable socket failures, and detach readers before disposing a revoked replica. Allow direct literal input to request a server-checked rebase while reviewed edits keep their captured revision.

  宿主可将房间和授权元数据写入同一 SQLite 事务。读取权限撤回时先卸下工作台视图，再关闭副本。直接录入允许由服务端检查非重叠范围，经过审阅的改动按原修订提交。

- Support direct literal values and formulas for single-cell `setCells` targets. The formula bar and workbook assistant use the same command for recalculation, review and undo.

  `setCells` 支持对单格直接写入字面值或公式。公式栏与工作簿助手共用该命令及重算、审批和撤销事务。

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

- Stage and recalculate successive edits in a local workbook assistant request. Read proposed results during the turn, then review, apply, and undo the combined edit as a single transaction.

  本地工作簿助手可在一轮任务中连续暂存修改并重算。助手能读取候选结果后继续操作，整批改动一次审阅、提交和撤销。

- Add native commands to split worksheet data by typed values and combine ranges by column position or title. Share previews and reviewed edits with the workbook AI tools. Export independent typed data copies, including ZIP archives of separate XLSX workbooks.

  新增按原始类型和值拆分工作表数据、按列位置或标题合并区域的原生命令。工作簿 AI 共用预览与审阅流程，数据副本可导出为独立 XLSX 或打包为 ZIP。

- Add a format painter with single and repeat modes and table style previews in Home and Efficiency. Apply styles through reversible workbook edits that preserve cell inputs and save as ordinary XLSX formatting.

  开始页支持单次和连续格式刷，开始与效率页都可预览并应用表格样式。格式通过工作簿事务统一保存和撤销，保留原输入，并写入原生 XLSX 样式。

- Set email, website, mobile number, and resident ID column types. Preserve literal digits and prefixes, validate edits, and retain native links through XLSX round trips.

  支持设置电子邮箱、网址、手机号码和身份证号码列类型，校验输入并保留号码的完整字符、前缀及 XLSX 原生链接。

- Add automatic delimiter detection, labelled text extraction, and an AI Text to Columns workflow with a checked output range and a native split review.

  分列新增分隔符自动识别、按标签提取字段和 AI 分列。AI 分列使用确认的输出范围，调用原生分列预览并在写入前提交审阅。

- Extract unique displayed values from a workbook selection into a new worksheet. The worksheet editor and AI use the same format-aware preview, write, and undo.

  将选区里的唯一显示值提取到新工作表。工作台与 AI 共用遵循单元格数字格式的预览、写入和撤销。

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

- Fill blank worksheet cells from existing examples. Review inferred rules and typed results from the Data ribbon, Ctrl/Command+E, or the shared workbook assistant before applying a single undoable edit.

  从已有样例推导规律并填充工作表中的空格。可从数据功能区、Ctrl/Command+E 或工作簿助手预览规则及结果，确认后作为一次可撤销的编辑提交。

- Include records after blank rows in an ordinary worksheet filter and extend its range as data is entered. Keep the current filter criteria and hidden rows until the filter is reapplied. Save the setting in XLSX and let the workbook assistant propose the same change for review.

  普通筛选可以纳入空行后面的记录，随录入扩展范围，并在重新应用前保留现有条件和隐藏行。XLSX 保存跟随设置，工作簿助手也可提交同样的变更供审阅。

- Use Excel row formulas in advanced filter criteria. Preview, apply, reapply and copy matches through the same workbook calculation. The workbench and assistant use the same review and undo behavior.

  高级筛选支持按 Excel 规则逐行试算公式条件。预览、应用、重新应用和复制共用工作簿计算，工作台与助手沿用同一审阅和撤销流程。

- Sort column records from left to right by one or more worksheet rows. The Data dialog and AI share the same command, with color keys, relative formulas, preserved hidden columns, undo, collaboration, and XLSX round trips.

  普通区域可按一个或多个工作表行从左到右排序。数据对话框和 AI 共用工作簿命令，支持颜色、相对公式、隐列原位保留、撤销、协作和 XLSX 保存重开。

- Filter records by one or more displayed conditional icons, including cells without an icon. Use the same icons for quick or multilevel sorting, workbook tools, and native XLSX round trips.

  支持按一个或多个条件格式图标筛选记录，也可筛选无图标的单元格。表头快速排序、多级排序、AI 工具和 XLSX 保存重开使用同一图标身份。

- Locate all or matching worksheet validation rules, edit exact multi-area selections, and update or clear matching rules together with relative references, permission checks, and undo.

  工作表可定位全部或相同的数据有效性规则，编辑不连续的精确选区，并一次修改或清除相同规则。相对引用按目标位置平移，改动受权限检查并可撤销。

- Show mixed font, size, text effects, and colors in the workbook toolbar. Whole-row and whole-column selections use sparse style counts. A mixed text effect can be applied to all selected cells with one undoable action.

  工作簿工具栏显示字体、字号、文字效果和颜色的混合状态。整行整列选区使用稀疏样式计数。混合文字效果可一次应用到选区，并支持撤销。

- Let cell hyperlinks target workbook and worksheet defined names and preserve them as native XLSX destinations. The worksheet ribbon also inserts symbols into the active cell draft at the caret or character selection.

  单元格链接可指向工作簿和工作表的定义名称，并按原生 XLSX 目标保存。工作表的插入功能区可从符号面板向当前草稿的光标或字符选区插入符号。

- Save named worksheet filter views for ordinary ranges and native tables. Workbook readers can open these views independently, while authorized editors and assistants share the same reversible commands. Preserve the definitions in XLSX.

  支持为普通筛选区域和原生表保存命名工作表视图。成员可各自切换，拥有权限的编辑者和 AI 共用可撤销命令。命名定义随 XLSX 保存和重开。

- Edit worksheet page breaks, headers, footers, and starting page numbers from print settings or through the workbook assistant. Keep them across XLSX saves and use the same pagination in preview and PDF.

  通过打印设置或工作簿助手编辑手工分页符、页眉页脚和起始页码。XLSX 保存时保留这些配置，预览和 PDF 共用同一份分页结果。

- Sort a filter range in one worksheet session. The grid starts after its native services register and maps selection, edits and clipboard operations to the underlying workbook records.

  支持在当前会话对筛选区域排序。网格在原生服务注册后启动，按对应的工作簿记录处理选区、编辑和剪贴板操作。

- Keep conditional data bars and progress bars in worksheet image and PDF output. Copy an authorized range as a PNG from the worksheet context menu.

  工作表图片和 PDF 保留条件格式数据条及进度条。通过网格右键菜单将有读取权限的选区复制为 PNG。

- Save worksheet print areas, repeated titles, and physical page settings in XLSX. Use the saved layout for PDF preview and export, with shared undoable commands for the workbench and assistant.

  将工作表的打印区域、重复标题和页面参数保存到 XLSX。PDF 预览与导出可使用已保存的设置，工作台与助手共用支持撤销的命令。

- Add reversible worksheet range borders for inside, outside, all, and individual edges. The command accepts native stroke styles and RGB colors and preserves the perimeter of merged cells.

  新增可撤销的区域边框命令，支持内框、外框、全框及单边。命令接受原生线型和 RGB 颜色，保留合并区域的外缘。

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

- Fit automatic worksheet rows to their visible wrapped content in PNG, JPG, and PDF exports. Honor fixed row heights and retain complete row geometry in partial-column selections.

  导出 PNG、JPG 和 PDF 时按可见的换行内容适配自动行高。保留手工设置的固定行高，只导出部分列时也采用对应整行的高度。

- Fit automatic worksheet rows to wrapped text on open and after content, format, or column width changes. Keep fixed row heights and XLSX height settings.

  打开工作表及更改内容、样式或列宽后，自动行高随换行文本调整。保留固定行高与 XLSX 的行高设置。

- Read large worksheets in batches and reduce temporary allocations when opening XLSX files. The reader retains native metadata, cell values, and the original package for write-back.

  大工作表按批读取行数据，减少打开 XLSX 文件时的临时内存。保留原生元数据、单元格内容及用于写回的原件。

- Preview embedded floating PNG and JPEG images at their native XLSX anchors and include them in image and PDF exports. Preserve the original package for download.

  在原生 XLSX 锚点预览嵌入式 PNG 和 JPEG 浮动图片，并将图片包含在图像和 PDF 导出中。保留可原样下载的源文件。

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
