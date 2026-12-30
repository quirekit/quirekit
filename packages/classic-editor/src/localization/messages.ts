import { editorFontHubMessages } from "@quirekit/editor-ui/controls";
import { textToolLabels } from "@quirekit/editor-ui/workspace";
import { openPasswordMessages } from "./open-password";
import type {
  ClassicEditorBilingualText,
  ClassicEditorLocale
} from "@classic/types";

const messageDefinitions = {
  edit: ["编辑", "Edit"],
  undo: ["撤销", "Undo"],
  redo: ["重做", "Redo"],
  insert: ["插入", "Insert"],
  graphics: ["绘图", "Graphics"],
  importDocument: ["导入", "Import"],
  exportDocument: ["导出", "Export"],
  importingDocumentFormat: ["正在导入 {format}…", "Importing {format}…"],
  exportingDocumentFormat: ["正在导出 {format}…", "Exporting {format}…"],
  documentImported: ["已导入 {fileName}", "Imported {fileName}"],
  documentImportCompleted: ["导入完成", "Import completed"],
  documentExportCompleted: ["导出完成", "Export completed"],
  documentOperationDetails: ["查看详情", "View details"],
  documentDownloadStarted: [
    "已开始下载 {fileName}",
    "Download started: {fileName}"
  ],
  documentImportFailed: [
    "导入失败，当前文档未更改",
    "Import failed; current document unchanged"
  ],
  documentExportFailed: ["导出失败", "Export failed"],
  documentImportCompatibilityIssues: [
    "导入完成，但发现 {count} 个兼容性问题",
    "Import completed with {count} compatibility issue(s)"
  ],
  documentExportCompatibilityIssues: [
    "导出完成，但发现 {count} 个兼容性问题",
    "Export completed with {count} compatibility issue(s)"
  ],
  documentImportContentLoss: [
    "已导入，但有 {count} 处内容未能完整保留",
    "Imported, but {count} item(s) could not be kept intact"
  ],
  documentExportContentLoss: [
    "已导出，但有 {count} 处内容未能完整保留",
    "Exported, but {count} item(s) could not be kept intact"
  ],
  documentImportCompatibilityNotes: [
    "导入完成，并有 {count} 条兼容性说明",
    "Import completed with {count} compatibility note(s)"
  ],
  documentExportCompatibilityNotes: [
    "导出完成，并有 {count} 条兼容性说明",
    "Export completed with {count} compatibility note(s)"
  ],
  documentImportPreservedCompatibilityInformation: [
    "导入完成，已保留 {count} 项兼容信息，无内容丢失",
    "Import completed; preserved {count} compatibility item(s) with no content loss"
  ],
  documentExportPreservedCompatibilityInformation: [
    "导出完成，已保留 {count} 项兼容信息，无内容丢失",
    "Export completed; preserved {count} compatibility item(s) with no content loss"
  ],
  documentDiagnosticLastRenderedPageBreakPreserved: [
    "历史分页位置提示：已保留来源应用上次排版时记录的分页位置；它不会被当作作者设置的强制分页。",
    "Historical pagination hint: preserved the page position recorded by the source application without treating it as an authored page break."
  ],
  documentDiagnosticInlineContentControlPreserved: [
    "行内内容控件：已完整保留 Word 控件及其可编辑内容，内容仍由对应的原生功能处理。",
    "Inline content control: preserved the Word control and its editable content, which remains owned by the corresponding native feature."
  ],
  documentDiagnosticCodecFailed: [
    "这一处内容转换出错，已尽量保留其中的文字。",
    "This content failed to convert; its text was kept where possible."
  ],
  documentDiagnosticExportTextFallback: [
    "这一处内容已按纯文本导出，原有格式和结构未保留。",
    "This content was exported as plain text without its formatting or structure."
  ],
  documentDiagnosticExportDropped: [
    "这一处内容无法导出，且不含可保留的文字，已从文件中省略。",
    "This content could not be exported and had no text to keep, so it was omitted."
  ],
  documentDiagnosticSchemaInvalidBlock: [
    "这一段内容不符合编辑器的文档结构，已按纯文本导入。",
    "This block does not fit the editor's document structure and was imported as plain text."
  ],
  documentDiagnosticContributionSkipped: [
    "文档的一项附加数据未能写入，已跳过。",
    "One piece of supplementary document data could not be written and was skipped."
  ],
  documentDiagnosticTableRevisionFallback: [
    "表格中未处理的修订无法原样保存，已按接受修订后的结果导出。",
    "Pending table revisions could not be saved as-is and were exported as accepted."
  ],
  documentDiagnosticPictureDropped: [
    "这张图片无法嵌入导出文件，已省略。",
    "This picture could not be embedded in the exported file and was omitted."
  ],
  documentDiagnosticSectionMissingDefaulted: [
    "文档没有页面设置，已按 A4 默认页面导入。",
    "The document has no page settings and was imported with the default A4 page."
  ],
  documentDiagnosticSectionTrailingContentAdopted: [
    "文档末尾的页面设置之后还有内容，已归入最后一节。",
    "Content after the final page settings was placed in the last section."
  ],
  documentDiagnosticLocate: ["定位", "Locate"],
  documentCompatibilityInformation: [
    "查看兼容信息",
    "View compatibility information"
  ],
  documentDiagnosticDetails: ["诊断详情", "Diagnostic details"],
  documentDiagnosticCopyActions: ["复制诊断详情", "Copy diagnostic details"],
  documentDiagnosticCopyAll: ["复制全部", "Copy all"],
  documentDiagnosticCopyDeduplicated: ["去重复制", "Copy deduplicated"],
  documentDiagnosticCopied: ["已复制", "Copied"],
  documentDiagnosticCopyFailed: ["复制失败", "Copy failed"],
  documentDownloadRequested: ["已开始下载", "Download started"],
  documentOpenFailed: ["无法打开文件", "Could not open the file"],
  documentImportUnreadable: ["无法读取文件内容，当前文档仍可编辑。可以在原应用中另存一份，再重新打开。", "This file could not be read. You can keep editing the current document. Save a new copy in the source app and try opening it again."],
  documentImportProtected: ["无法读取这个受保护的文件。请在原应用中打开并保存一份可读取的副本。", "This protected file could not be read. Open it in the source app and save a readable copy."],
  documentImportTryAgain: ["请重新选择文件。若问题持续，可以复制技术报告以便排查。", "Choose the file again. If the problem persists, copy the technical report for support."],
  documentExportTryAgain: ["请重试导出。你可以继续编辑当前文档。", "Try exporting again. You can continue editing the current document."],
  documentChooseFileAgain: ["重新选择文件", "Choose file again"],
  documentRetryExport: ["重试导出", "Retry export"],
  documentReviewResult: ["查看结果", "View result"],
  documentOperationStatus: ["文件操作状态", "File operation status"],
  documentOperationResult: ["文件操作结果", "File operation result"],
  documentCopyTechnicalReport: ["复制技术报告", "Copy technical report"],
  documentResultAppearance: ["部分样式显示有差异", "Some formatting looks different"],
  documentResultAppearanceDetail: ["部分线条、形状或排版用了近似样式。需要精确外观时，请和原件对照。", "Some lines, shapes, or layout were approximated. Compare with the original if appearance matters."],
  documentResultFeature: ["部分功能需要核对", "Some features need checking"],
  documentResultFeatureDetail: ["文档可以继续使用。如需重新计算或编辑相关对象，请先在原应用中核对。", "You can continue using the document. Check the affected objects in the source app before recalculating or editing them."],
  documentResultMedia: ["部分图像或预览不可用", "Some images or previews are unavailable"],
  documentResultMediaDetail: ["请对照原件检查图片或嵌入对象。需要时可以重新插入图片。", "Check the images or embedded objects against the original. Insert the images again if needed."],
  documentResultContent: ["部分内容未能完整保留", "Some content could not be kept intact"],
  documentResultContentDetail: ["请和原件对照，核对重要文字、图片及文档结构后再使用这份文件。", "Compare important text, images, and structure with the original before relying on this copy."],
  documentResultRevision: ["有 {count} 处修订没能写进这个文件", "Tracked changes that could not be stored in this file: {count}"],
  documentResultRevisionInsertion: ["插入 {count} 处", "insertions: {count}"],
  documentResultRevisionDeletion: ["删除 {count} 处", "deletions: {count}"],
  documentResultRevisionMove: ["移动 {count} 处", "moves: {count}"],
  documentResultRevisionFormat: ["格式改动 {count} 处", "formatting changes: {count}"],
  documentResultRevisionStructure: ["表格、分节等结构改动 {count} 处", "changes to tables, sections and other structure: {count}"],
  documentResultRevisionSeparator: ["、", ", "],
  documentResultRevisionDetail: ["{kinds}。这些地方已按现在的样子保存，文字和图片都不会少，但重新打开后不能再接受或拒绝。编辑器里的修订不受影响；要完整保留修订，请导出为 QuireKit 文档包（.qdoc）。", "They are {kinds}. Each was saved as it looks now, with all its text and pictures, but it can no longer be accepted or rejected after the file is opened again. The changes in the editor stay. To keep them all, export a QuireKit document package (.qdoc)."],
  documentResultNoteTextBox: ["注释里的文本框已写成文字", "Text boxes in notes were saved as text"],
  documentResultNoteTextBoxDetail: ["脚注、尾注或批注里有 {count} 个文本框，会写成普通文字，因为 Word 打不开注释里有文本框的文件。当前窗口里的文本框不受影响。", "{count} text box(es) in footnotes, endnotes or comments were saved as ordinary text, because Word cannot open a file with text boxes there. The text boxes in this window stay as they are."],
  documentResultImprint: ["版记的位置可能与窗口里不同", "The imprint may be on another page than in this window"],
  documentResultImprintDetail: ["版记在一页里放不下，或者没有排出它的位置，文件里会让它另起一个偶数页，可能多出一两页。版记的内容不会少，重新打开后仍会自动排版。", "The imprint does not fit on one page, or its place is not known. In the file it starts on an even page of its own, which may add a page or two. Nothing in it is lost, and it is placed automatically again when the file is reopened."],
  documentUnlinkedControls: ["有 {count} 处控件未关联参数", "Unlinked controls ({count})"],
  documentUnlinkedControlsDetail: [
    "无法确认这些控件对应哪个参数，已保留原文。需要同步填写时，请在电脑上进入设计模式，右键点击可编辑的控件，选择「转为参数」。",
    "The original text was kept because the link could not be verified. To sync an editable control, open design mode on a computer, right-click the control and choose Convert to parameter."
  ],
  documentResultReview: ["建议核对文件内容", "Check the file contents"],
  documentResultReviewDetail: ["有一部分内容需要核对。可以打开原件比对，并在需要协助时复制技术报告。", "Part of the file needs checking. Compare it with the original and copy the technical report if you need help."],
  quireKitJson: ["QuireKit JSON", "QuireKit JSON"],
  quireKitDocumentPackage: ["QuireKit 文档包", "QuireKit document package"],
  horizontalRule: ["分隔线", "Horizontal rule"],
  rule: ["分隔线", "Rule"],
  horizontalRulePresets: ["分隔线样式", "Horizontal rule styles"],
  horizontalRuleThin: ["细单线", "Thin line"],
  horizontalRuleStandard: ["标准单线", "Standard line"],
  horizontalRuleThick: ["粗单线", "Thick line"],
  horizontalRuleDouble: ["双线", "Double line"],
  horizontalRuleDotted: ["点线", "Dotted line"],
  horizontalRuleDashed: ["虚线", "Dashed line"],
  horizontalRuleShaded: ["立体阴影线", "Shaded line"],
  view: ["视图", "View"],
  ruler: ["标尺", "Ruler"],
  underlineStyles: ["下划线样式", "Underline styles"],
  invisibleCharacters: ["显示不可见字符", "Show invisible characters"],
  hiddenText: ["显示隐藏文字", "Show hidden text"],
  outline: ["大纲", "Outline"],
  properties: ["属性", "Properties"],
  home: ["开始", "Home"],
  history: ["历史记录", "History"],
  text: ["文本", "Text"],
  fontFamily: ["字体", "Font family"],
  fontSize: ["字号", "Font size"],
  increaseFontSize: ["增大字号", "Increase font size"],
  decreaseFontSize: ["减小字号", "Decrease font size"],
  textColor: ["字体颜色", "Text color"],
  backgroundColor: ["文字背景色", "Text background color"],
  textHighlight: ["荧光笔", "Text highlight color"],
  resetColor: ["清除颜色", "Reset color"],
  defaultColor: ["默认", "Default"],
  recentColors: ["最近使用颜色", "Recent colors"],
  recentFonts: ["最近使用", "Recent fonts"],
  commonFonts: ["常用字体", "Common fonts"],
  localFonts: ["本机字体", "Local fonts"],
  enableLocalFonts: ["启用本机字体…", "Enable local fonts…"],
  readingLocalFonts: ["正在读取本机字体…", "Reading local fonts…"],
  deniedLocalFonts: ["请在浏览器中允许访问本机字体", "Allow local fonts in site settings"],
  retryLocalFonts: ["重新读取本机字体", "Retry loading local fonts"],
  moreColors: ["更多颜色", "More colors"],
  allScriptFonts: ["全部文字字体", "All-script font"],
  eastAsianFont: ["中文 / 东亚文字字体", "Chinese / East Asian font"],
  latinFont: ["西文字体", "Latin / Western font"],
  complexScriptFont: ["复杂文字字体", "Complex-script font"],
  documentFont: ["文档字体设置", "Document font settings"],
  globalSettings: ["全局设置", "Global settings"],
  globalFontSettingsDescription: [
    "分别设置文档默认的中文和西文字体。已有直接格式不会被修改。",
    "Set the document's default Chinese and Western fonts separately. Existing direct formatting is preserved."
  ],
  allScriptFontsShort: ["全部", "All"],
  eastAsianFontShort: ["中文", "Chinese"],
  latinFontShort: ["西文", "Latin"],
  complexScriptFontShort: ["复杂文字", "Complex script"],
  fontTargetMenu: ["字体应用到", "Apply font to"],
  eastAsianFontMark: ["中文", "CJK"],
  latinFontMark: ["西文", "Latin"],
  complexScriptFontMark: ["复杂", "CTL"],
  documentFontShort: ["文档字体设置", "Document font settings"],
  ...editorFontHubMessages,
  manageFonts: ["管理字体", "Manage fonts"],
  fontSourceNotice: ["内置字体源已可使用；需要密钥的来源请先配置。网络可用性取决于字体提供方。", "Built-in sources are ready to use; configure sources that require a key. Network availability depends on the provider."],
  fontAddFailed: ["添加字体失败", "Could not add font"],
  fontCacheRecorded: ["已保存缓存记录", "Cache recorded"],
  clearFontFilters: ["清除筛选", "Clear filters"],
  advancedFontSources: ["高级：自定义字体源", "Advanced: custom sources"],
  customFontSources: ["自定义字体源", "Custom font sources"],
  noCustomFontSources: ["还没有添加自定义字体源", "No custom font sources yet"],
  noSourceSettings: ["此字体源无需额外设置", "This source needs no additional settings"],
  searchingFonts: ["正在搜索…", "Searching…"],
  fontWeight100: ["极细", "Thin"],
  fontWeight200: ["特细", "ExtraLight"],
  fontWeight300: ["细体", "Light"],
  fontWeight500: ["中粗", "Medium"],
  fontWeight600: ["半粗", "SemiBold"],
  fontWeight800: ["超粗", "ExtraBold"],
  fontWeight900: ["特粗", "Black"],
  previewReady: ["已预览", "Preview ready"],
  previewFontFailed: ["字体预览加载失败", "Font preview failed"],
  noImportedFonts: ["还没有添加字体", "No fonts added yet"],
  searchSourceFirst: ["请先完成字体源设置", "Configure this font source before searching"],
  fontSearchFailed: ["搜索字体失败", "Font search failed"],
  close: ["关闭", "Close"],
  fontSubstituted: [
    "使用 {rendered} 替代显示",
    "Displaying with {rendered}"
  ],
  fontOptionSubstituted: ["替代：{rendered}", "Substitute: {rendered}"],
  fontOptionUnresolved: ["替代：备用字体", "Substitute: fallback font"],
  fontUnresolved: [
    "使用备用字体显示",
    "Displaying with a fallback font"
  ],
  externalFontSource: ["来源：{source}", "Source: {source}"],
  externalFontLicense: ["许可：{license}", "License: {license}"],
  externalFontNotice: [
    "仅在点击下载后连接字体源；字体文件由该来源提供。",
    "The provider is contacted only after you click download; it supplies the font files."
  ],
  downloadAndUseFont: ["下载并使用", "Download and use"],
  downloadingFont: ["正在下载…", "Downloading…"],
  fontInstalled: ["已安装", "Installed"],
  retryFontDownload: ["重试下载", "Retry download"],
  fontDownloadFailed: ["字体下载失败", "Font download failed"],
  content: ["内容", "Content"],
  panels: ["面板", "Panels"],
  ...textToolLabels,
  ...openPasswordMessages,
  formatPainter: ["格式刷", "Format painter"],
  clearFormatting: ["清除格式", "Clear formatting"],
  documentProperties: ["文档属性", "Document properties"],
  documentMenus: ["文档菜单", "Document menus"],
  documentTasks: ["文档任务", "Document tasks"],
  moreTasks: ["更多任务", "More tasks"],
  showSidebarPanel: ["展开{panel}", "Show {panel}"],
  hideSidebarPanel: ["收起{panel}", "Hide {panel}"],
  resizeOutline: ["调整大纲宽度", "Resize outline"],
  resizeOutlineHint: ["拖动或按左右方向键调整宽度，双击恢复默认", "Drag or use the arrow keys to resize. Double-click to reset."],
  documentStatus: ["文档状态", "Document status"],
  documentName: ["文档名称", "Document name"],
  menu: ["菜单", "Menu"],
  fileMenu: ["文件", "File"],
  fileMenuBack: ["返回文件菜单", "Back to File"],
  importPackage: ["QuireKit 文档包…", "QuireKit document package…"],
  importJson: ["QuireKit JSON…", "QuireKit JSON…"],
  packageIncludesResources: ["包含文档与引用资源", "Includes the document and linked resources"],
  untitledDocument: ["未命名文档", "Untitled document"],
  developerWorkspace: ["诊断工作区", "Diagnostic workspace"],
  quickActions: ["快速操作", "Quick actions"],
  selectionActions: ["选区操作", "Selection actions"],
  documentRibbon: ["文档功能区", "Document ribbon"],
  moreCommands: ["更多命令", "More commands"],
  documentPages: ["文档页面", "Document pages"],
  documentLoading: ["正在加载文档…", "Loading document…"],
  renderingBackend: ["渲染方式", "Rendering backend"],
  interfaceLanguage: ["界面语言", "Interface language"],
  mixed: ["多值", "Mixed"],
  untitledHeading: ["未命名标题", "Untitled heading"],
  addHeadingsToOutline: ["添加标题后将在这里生成大纲。", "Add headings to build an outline."],
  mode: ["模式", "Mode"],
  paginatedCanvas: ["分页 Canvas", "Paginated Canvas"],
  paginatedSvg: ["分页 SVG", "Paginated SVG"],
  editable: ["可编辑", "Editable"],
  yes: ["是", "Yes"],
  no: ["否", "No"],
  caret: ["插入点", "Caret"],
  caretInTarget: ["插入点：{label}", "Caret in {label}"],
  selectedCharacters: ["已选择 {count} 个字符", "{count} selected"],
  selectedBlocks: ["已选择 {count} 个块", "Selected blocks: {count}"],
  selectedCells: ["已选中 {count} 个单元格", "Selected cells: {count}"],
  selectedImage: ["已选中图片", "Picture selected"],
  selectedObjects: ["已选中 {count} 个对象", "Selected objects: {count}"],
  objectTarget: ["对象", "Object"],
  nodeTarget: ["对象：{label}", "Object: {label}"],
  imageTarget: ["图片：{label}", "Image: {label}"],
  imageObjectTarget: ["图片", "Image"],
  tableTarget: ["表格", "Table"],
  tableTargetDimensions: [
    "表格 {rows} 行 × {columns} 列",
    "Table {rows} × {columns}"
  ],
  tableCellTarget: [
    "表格 {rows} 行 × {columns} 列，第 {row} 行第 {column} 列",
    "Table {rows} × {columns}, row {row}, column {column}"
  ],
  tableSelectedCells: [
    "表格：已选择 {count} 个单元格",
    "Table: {count} cells selected"
  ],
  contentControlTarget: ["内容控件", "Content control"],
  controlTarget: ["控件：{label}", "Control: {label}"],
  documentStoryTarget: ["文档正文", "Document body"],
  storyTarget: ["文档区域：{label}", "Document area: {label}"],
  statusModeEdit: ["编辑模式", "Editing"],
  statusModeReadOnly: ["只读模式", "Read only"],
  statusModeTemplate: ["模板模式", "Template mode"],
  statusModeFill: ["填写模式", "Fill mode"],
  statusLocked: ["已锁定", "Locked"],
  wordCountOne: ["{count} 字", "{count} word"],
  wordCountMany: ["{count} 字", "{count} words"],
  printLayout: ["打印布局", "Print layout"],
  starterDocument: [
    "开始使用 QuireKit Classic Editor 写作。",
    "Start writing with QuireKit Classic Editor."
  ]
} as const;

/** Stable keys for all product-owned built-in copy. */
export type BuiltinClassicEditorMessageKey = keyof typeof messageDefinitions;

/** Replacement values accepted by parameterized built-in messages. */
export type BuiltinClassicEditorMessageParameters = Readonly<
  Record<string, string | number>
>;

/** Every built-in message key, exposed for completeness tests and diagnostics. */
export const builtinClassicEditorMessageKeys = Object.freeze(
  Object.keys(messageDefinitions) as BuiltinClassicEditorMessageKey[]
);

/**
 * Returns complete bilingual text for one product-owned message.
 *
 * @param key - Stable built-in message key.
 * @returns Frozen Chinese and English contribution copy.
 */
export function getBuiltinClassicEditorText(
  key: BuiltinClassicEditorMessageKey
): ClassicEditorBilingualText {
  const [zhCN, en] = messageDefinitions[key];
  return Object.freeze({ "zh-CN": zhCN, en });
}

/**
 * Resolves and formats one product-owned message for the active locale.
 *
 * @param locale - Active Classic Editor locale.
 * @param key - Stable built-in message key.
 * @param parameters - Optional named placeholder replacements.
 * @returns Localized product copy with every placeholder resolved.
 */
export function resolveBuiltinClassicEditorMessage(
  locale: ClassicEditorLocale,
  key: BuiltinClassicEditorMessageKey,
  parameters: BuiltinClassicEditorMessageParameters = {}
): string {
  const template = getBuiltinClassicEditorText(key)[locale];
  return template.replace(/\{([A-Za-z][A-Za-z0-9]*)\}/gu, (_placeholder, name: string) => {
    const value = parameters[name];
    if (value === undefined) {
      throw new RangeError(`Missing Classic Editor message parameter "${name}".`);
    }
    return String(value);
  });
}
