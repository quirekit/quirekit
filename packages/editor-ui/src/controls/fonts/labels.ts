/** Built-in copy shared by standalone and document-bound libraries. */
export const editorFontHubMessages = {
  sourceSettings: ["字体源设置", "Source settings"],
  saveSourceSettings: ["保存设置", "Save settings"],
  sourceSettingsSaved: ["设置已保存在当前浏览器", "Settings saved in this browser"],
  sourceSecretNotice: [
    "密钥只保存在当前浏览器，不写入文档。",
    "Keys stay in this browser and are never written into documents."
  ],
  sourceLocalNotice: [
    "设置只保存在当前浏览器，不写入文档。",
    "Settings stay in this browser and are never written into documents."
  ],
  noFontSources: ["没有配置字体源", "No font sources configured"],
  fontSettingRequired: ["请填写此项后保存", "Complete this field before saving"],
  importingFont: ["正在添加…", "Adding…"],
  cancel: ["取消", "Cancel"],
  fontDescriptorHelp: ["仅适用于提供 QuireKit 字体目录协议的来源。请填写来源提供的 JSON 描述地址，不是网站首页、CSS 或字体文件链接。", "For sources implementing the QuireKit font catalog protocol. Paste their JSON descriptor URL, not a homepage, CSS, or font file URL."],
  removeFontSource: ["移除源", "Remove source"],
  sourceEnabled: ["字体源已启用", "Font source enabled"],
  sourceRemoved: ["字体源已移除，已添加字体仍会保留", "Source removed; added fonts are retained"],
  confirmRemoveSource: ["移除字体源？", "Remove source?"],
  removeSourceNotice: ["已添加的字体会保留。", "Imported fonts will be kept."],
  addFontSource: ["添加字体源", "Add font source"],
  descriptorUrl: ["字体源描述文件 URL", "Font source descriptor URL"],
  testFontSource: ["测试连接", "Test source"],
  testingFontSource: ["正在测试…", "Testing…"],
  enableFontSource: ["启用字体源", "Enable source"],
  sourceValidated: ["字体源有效，可以启用", "Source is valid and ready to enable"],
  sourceTestFailed: ["字体源校验失败", "Font source validation failed"],
  catalogHelp: ["内置来源可直接浏览，也可连接自己的字体服务。", "Built-in catalogs are ready to browse. Connect your own below."],
  sourceHelp: ["连接静态样式表或兼容的 JSON 字体服务。", "Connect a static stylesheet or a compatible JSON font service."],
  sourceFormat: ["接入方式", "Source format"],
  stylesheet: ["静态 CSS 字体服务", "Static CSS stylesheet"],
  catalogJson: ["JSON 协议（高级）", "JSON protocol (advanced)"],
  sourceName: ["名称（可选）", "Name (optional)"],
  sourceExample: ["例如：公司字体库", "Company fonts"],
  stylesheetUrl: ["字体 CSS 地址", "Font stylesheet URL"],
  stylesheetAccess: ["样式表可以使用相对字体路径；CSS 与字体文件需允许当前站点访问。", "The stylesheet may use relative font URLs. CSS and font files must allow access from this site."],
  sourceUnavailable: ["当前宿主不支持此接入方式。", "Source connection is unavailable."],
  browseFonts: ["浏览字体", "Browse fonts"],
  fontHub: ["字体中心", "Font Hub"],
  fontCatalog: ["字体库", "Font library"],
  importedFonts: ["已添加字体", "Added fonts"],
  fontHubNotice: ["添加后可在工具栏选择使用，不会自动修改文档或安装系统字体。", "After adding, choose the font in the toolbar. This does not change the document or install system fonts."],
  fontPreviewText: ["预览样文", "Preview text"],
  fontPreviewSize: ["预览字号", "Preview size"],
  fontPreviewHint: ["点击预览会加载字体资源，样文不会发送给字体源。", "Preview loads font resources; sample text is not sent to the provider."],
  collapseFontPreview: ["收起预览", "Hide preview"],
  fontRemoveNotice: ["移除字体及其浏览器缓存，不会修改文档中的字体设置。使用它的文档可能显示替代字体。", "Removes the font and its browser cache, not the document's font settings. Documents using it may display a fallback."],
  confirmRemoveFont: ["确认移除", "Confirm removal"],
  retryFontSearch: ["重试", "Retry"],
  configureFontSource: ["配置字体源", "Configure source"],
  fontSources: ["字体源", "Font sources"],
  selectFontSource: ["选择字体源", "Select font source"],
  searchFonts: ["搜索字体", "Search fonts"],
  searchFontPlaceholder: ["输入字体名称", "Search by font family"],
  filterByLanguage: ["按语言筛选", "Filter by language"],
  allLanguages: ["全部语言", "All languages"],
  allFonts: ["全部字体", "All fonts"],
  searchResults: ["搜索结果", "Search results"],
  recommendedFonts: ["推荐字体", "Recommended fonts"],
  addRecommendedFonts: ["添加全部", "Add all"],
  recommendedFontsAdded: ["推荐字体已添加", "Recommended fonts added"],
  available: ["已可用", "Available"],
  previewFont: ["预览", "Preview"],
  importFont: ["添加", "Add"],
  licenseInformation: ["许可", "License"],
  importAndDownload: ["离线可用", "Available offline"],
  imported: ["已添加", "Added"],
  removeFont: ["移除", "Remove"],
  noFontResults: ["没有找到字体", "No fonts found"],
} as const;

/** @param zh Whether the library uses Chinese.
 * @param key Catalog message. @returns Localized interface text. */
export function editorFontHubText(zh: boolean, key: keyof typeof editorFontHubMessages): string {
  return editorFontHubMessages[key][zh ? 0 : 1];
}

const FONT_CATEGORY_LABELS: Readonly<
  Record<string, Readonly<Record<"zh-CN" | "en", string>>>
> = {
  display: { "zh-CN": "展示", en: "Display" },
  handwriting: { "zh-CN": "手写", en: "Handwriting" },
  monospace: { "zh-CN": "等宽", en: "Monospace" },
  sans: { "zh-CN": "无衬线", en: "Sans serif" },
  "sans-serif": { "zh-CN": "无衬线", en: "Sans serif" },
  serif: { "zh-CN": "衬线", en: "Serif" }
};

/** @param category Provider category. @param locale Active language.
 * @returns Localized category, preserving unrecognized provider descriptions. */
export function editorFontCategory(category: string | undefined, locale: "zh-CN" | "en"): string {
  if (!category) return "";
  return FONT_CATEGORY_LABELS[category.toLocaleLowerCase("en-US")]?.[locale] ?? category;
}

export const editorFontPreviewSizes = [18, 24, 32].map(value => ({ value: String(value), label: value + " px" }));
