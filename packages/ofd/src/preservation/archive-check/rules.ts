import type { ArchiveFacts } from "./facts";
import type { ArchiveRasterEvidence } from "./raster/types";
import type { ArchiveFinding, OFDArchiveCheckItem, OFDArchiveCheckLevel, OFDArchiveCheckStatus } from "./types";

/** Tables 6.2.6 c asks a font subset to keep, besides its outlines. */
const fontTables = ["cmap", "head", "hhea", "hmtx", "maxp", "name", "OS/2", "post"];

/**
 * Decides every GB/T 42133-2022 item from the gathered facts.
 * @param facts - What the package contains.
 * @returns Items in clause order.
 */
export function decideArchiveItems(facts: ArchiveFacts): OFDArchiveCheckItem[] {
  const items: OFDArchiveCheckItem[] = [];
  const add = (
    id: string,
    clause: string,
    title: string,
    level: OFDArchiveCheckLevel,
    status: OFDArchiveCheckStatus,
    detail: string,
    handling: string,
    found: readonly (ArchiveFinding | string)[] = []
  ) =>
    items.push(
      Object.freeze({
        id,
        clause,
        title,
        level,
        status,
        detail,
        handling,
        locations: Object.freeze(
          [
            ...new Set(
              found.map(item => (typeof item === "string" ? item : `${item.path}：${item.note}`))
            )
          ].slice(0, 5)
        )
      })
    );
  const check = (
    id: string,
    clause: string,
    title: string,
    found: readonly (ArchiveFinding | string)[],
    fail: string,
    pass: string,
    handling: string
  ) =>
    add(
      id,
      clause,
      title,
      "required",
      found.length ? "fail" : "pass",
      found.length ? fail.replace("{n}", String(found.length)) : pass,
      handling,
      found
    );
  const nonGoto = (scope: string) =>
    facts.actions
      .filter(action => action.scope === scope && action.kind !== "Goto")
      .map(action => ({ path: action.path, note: action.kind }));

  // Required: GB/T 42133-2022 chapter 6 states these as what archiving does.
  add("doc-type", "6.2.1 a", "主入口文档类型为 OFD-A", "required", facts.declared ? "pass" : "not-archived",
    facts.declared ? "主入口已声明 DocType=\"OFD-A\"。" : "当前是普通 OFD，尚未归档。编辑阶段的文档本应如此，这一项不算错误。",
    "归档时把主入口的 DocType 设为 OFD-A；其余必做项都通过后才应声明。");
  const missing = facts.references.filter(reference => !reference.target).map(reference => ({ path: reference.path, note: `${reference.kind} ${reference.location}` }));
  check("self-contained", "6.1", "显示、打印、交互用到的文件都在包内", missing, "{n} 处引用指向包内不存在的文件。",
    "资源、字体、图像、附件、自定义数据、签名等引用的文件都在包内。", "补齐缺失的文件，或去除引用它们的对象与条目。");
  check("single-document", "6.2.1 c", "不使用多文档机制", facts.docBodies > 1 ? ["OFD.xml"] : [], `文件包含 ${facts.docBodies} 个文档。`, "文件只有一个文档。", "按文档拆成多个文件，或合并为一个文档。");
  add("versions", "6.2.1 d、6.14", "保留多版本信息", "required", facts.versions.length ? "unverified" : "pass",
    facts.versions.length ? "文件含多版本信息，归档处理须原样保留，无法从当前文件判断是否已完整保留。" : "文件没有多版本信息。", "归档处理保留 Versions 及其文件。", facts.versions);
  const { disconnected, uncertain, unreadableGraphics } = facts.reachability;
  const unrelated = disconnected.length ? uncertain.length ? "unverified" : "fail" : "pass";
  const reachabilityDetail = unrelated === "pass" ? "包内条目均能由主入口引出。"
    : unrelated === "fail" ? `${disconnected.length} 个文件无法由主入口引出。`
      : `${disconnected.length} 个文件尚未找到引用，存在缺失、无法读取或未解释的部件，无法确认这些文件无关。`;
  add("unrelated-files", "6.2.1 e", "去除与主入口无关的文件", "required", unrelated, reachabilityDetail,
    "归档时只保留主入口及其引出的文件。", unrelated === "unverified" ? [...uncertain, ...disconnected] : disconnected);
  check("permissions", "6.2.2 a", "去除权限声明 Permissions", facts.permissions, "文档声明了权限 Permissions。", "没有权限声明。", "归档时删除 Permissions。");
  check("view-preferences", "6.2.2 b", "去除视图首选项 VPreferences", facts.preferences, "文档声明了视图首选项 VPreferences。", "没有视图首选项。", "归档时删除 VPreferences。");
  check("document-actions", "6.2.2 c", "去除非文档内跳转（Goto）的文档动作", nonGoto("document"), "有 {n} 个不是 Goto 的文档动作。", "文档动作只有 Goto 或没有。", "归档时删除这些文档动作。");
  const binary = facts.attachments.filter(item => !/^(txt|xml|text\/plain|application\/xml)$/iu.test(item.format)).map(item => ({ path: item.path, note: `${item.name}（${item.format || "未声明格式"}）` }));
  check("attachments", "6.2.2 d、6.15", "不予保留的附件以附件信息页或外部附件记录摘要", binary, "有 {n} 个非文本附件，按 6.15 应转换或移出。",
    facts.attachments.length ? "附件都是文本格式，可以保留。" : "没有附件。", "按附录 A 转换，或移出并在文档后附附件信息页（名称、格式、大小、摘要值）。");
  check("extensions", "6.2.2 e、6.12", "去除扩展信息 Extensions", facts.extensions, "文档带有扩展信息。", "没有扩展信息。", "归档时删除扩展信息；影响显示的先固化到页面内容。");
  const { defaultMismatch, defaultUnverified, repeated, omissionUnverified } = facts.pageAreas;
  const defaultStatus = defaultMismatch.length ? "fail" : defaultUnverified.length ? "unverified" : "pass";
  add("default-page-area", "6.2.3 a", "以使用最多的页面设置作为文档默认", "required", defaultStatus,
    defaultStatus === "fail" ? "文档默认页面设置不是使用最多的完整设置。"
      : defaultStatus === "unverified" ? "有页面或文档默认设置无法核对，无法确定使用最多的设置。"
        : "文档默认页面设置是使用最多的完整设置之一。",
    "按页面实际使用的完整区域统计，将使用最多的设置写入 CommonData 的 PageArea。", [...defaultMismatch, ...defaultUnverified]);
  check("page-actions", "6.2.3 c", "去除非文档内跳转的页面动作", nonGoto("page"), "有 {n} 个不是 Goto 的页面动作。", "页面动作只有 Goto 或没有。", "归档时删除这些页面动作。");
  add("layer-names", "6.2.3 d", "同名图层重命名", "required", facts.duplicateLayers.length ? "unverified" : "pass",
    facts.duplicateLayers.length ? "发现重复的图层 ID，名称需要另行核对。" : "GB/T 33190 的 Layer 未定义名称属性。",
    "存在扩展图层名称时按实际名称核对。重复 ID 依基础格式的标识规则处理。", facts.duplicateLayers);
  check("block-nesting", "6.2.3 e", "去除页面块嵌套", facts.nestedBlocks, "有 {n} 处页面块嵌套。", "没有页面块嵌套。", "归档时把嵌套的页面块展开；不可避免时不超过 3 层。");
  check("outline-actions", "6.2.5 a", "去除大纲中非文档内跳转的动作", nonGoto("outline"), "大纲中有 {n} 个不是 Goto 的动作。", "大纲动作只有 Goto 或没有。", "归档时删除这些大纲动作。");
  const dangling = facts.actions.filter(action => action.scope === "outline" && action.kind === "Goto"
    && ((action.bookmark !== undefined && !facts.bookmarks.has(action.bookmark)) || (action.pageId !== undefined && !facts.pageIds.has(action.pageId))))
    .map(action => ({ path: action.path, note: action.bookmark ? `书签 ${action.bookmark}` : `页面 ${action.pageId}` }));
  check("outline-targets", "6.2.5 b", "大纲跳转的书签或页面存在", dangling, "大纲中有 {n} 个跳转目标不存在。", "大纲跳转目标都存在。", "归档时删除目标不存在的跳转动作。");
  const unembedded = facts.fonts.filter(font => font.used && !font.file).map(font => ({ path: font.documentPath, note: `${font.name || `字体 ${font.id}`}` }));
  check("fonts-embedded", "6.2.6 b", "页面图元用到的字型都嵌入", unembedded, "{n} 个被文字用到的字型没有嵌入。", "文字用到的字型都已嵌入。", "归档时嵌入这些字型的子集；找不到字体文件时不能归档。");
  const tables = facts.fonts.filter(font => font.file).flatMap(font => {
    const present = sfntTables(font.file!), lacking = fontTables.filter(tag => !present.has(tag));
    if (!present.has("glyf") && !present.has("CFF ") && !present.has("CFF2")) lacking.push("轮廓表");
    return lacking.length ? [{ path: font.path ?? font.documentPath, note: `${font.name || font.id} 缺 ${lacking.join("、")}` }] : [];
    });
  check("font-tables", "6.2.6 c", "嵌入字型保留字形轮廓与度量相关的表", tables, "{n} 个嵌入字型缺少规定的表。", "嵌入字型保留了规定的表。", "归档时按 OpenType 规范重新子集化，保留 cmap、轮廓与度量表。");
  /**
   * @param field - Which raster requirement to aggregate.
   * @param id - Stable check item identifier.
   * @param clause - Standard clause.
   * @param title - Requirement name.
   * @param failure - Counted failure message.
   * @param success - Message when every resource passes.
   * @param handling - Guidance for unverified or failed items.
   */
  const raster = (field: keyof ArchiveRasterEvidence, id: string, clause: string, title: string, failure: string, success: string, handling: string): void => {
    const failed: ArchiveFinding[] = [];
    const unresolved: (ArchiveFinding | string)[] = [...unreadableGraphics];
    for (const { path, raster } of facts.media) {
      const finding = raster?.[field];
      if (finding?.status === "fail") failed.push({ path, note: finding.note });
      if (finding?.status === "unverified") unresolved.push({ path, note: finding.note });
    }
    const status = failed.length ? "fail" : unresolved.length ? "unverified" : "pass";
    const detail = failed.length ? failure.replace("{n}", String(failed.length))
      : unresolved.length ? "部分栅格资源或引用部件尚未验证。" : success;
    add(id, clause, title, "required", status, detail, handling, [...failed, ...unresolved]);
  };
  raster("format", "raster-formats", "6.2.6 e", "栅格图像限于 BMP、JPEG、PNG、JBIG2、JPEG2000、TIFF",
    "有 {n} 项栅格资源已识别为范围外的格式。", "已验证所有栅格图像的格式，或未发现栅格图像。", "核对原始资源的格式。超出范围的图像应转换后复查。");
  raster("customData", "image-custom-data", "6.2.6 f", "栅格图像不使用格式扩展携带自定义数据",
    "有 {n} 项栅格图像包含可确认的私有扩展块。", "已核对所有栅格图像的扩展内容，或未发现栅格图像。", "核对图像的扩展块。去除自定义内容后复核图像外观。");
  const av = facts.media.filter(media => /audio|video/iu.test(media.type)).map(media => ({ path: media.path, note: media.type }));
  check("audio-video", "6.2.6 g", "去除音频、视频资源并保留摘要", av, "有 {n} 个音视频资源。", "没有音视频资源。", "归档时去除音视频，以外部附件或注释备注保留摘要。");
  check("color-spaces", "6.3.1 b", "颜色空间限于灰度、RGB、CMYK", facts.colorSpaces, "有 {n} 个其他类型的颜色空间。", "颜色空间都是灰度、RGB 或 CMYK。", "归档时转换为这三种颜色空间之一。");
  const clips = [...facts.graphics.clips, ...unreadableGraphics], text = [...facts.graphics.text, ...unreadableGraphics];
  add("clips", "6.3.2", "去除覆盖整个外框或面积为 0 的裁剪区", "required", clips.length ? "unverified" : "pass",
    clips.length ? "文件含裁剪区或图元部件尚不可读，需要核对实际生效范围。" : "可达图元部件没有裁剪区。",
    "归档时去除这类裁剪区，面积为 0 的同时设为不可见。", clips);
  add("text-boundary", "6.3.3 a", "文字外接矩形取包住可见部分的最小矩形", "required", text.length ? "unverified" : "pass",
    text.length ? "文件含文字对象或图元部件尚不可读，需要按字体测量墨迹。" : "可达图元部件没有文字对象。",
    "归档时按字形墨迹收紧文字对象的外框。", text);
  const interpolation = facts.graphics.interpolated;
  const imageStatus = interpolation.length ? "fail" : unreadableGraphics.length ? "unverified" : "pass";
  add("image-interpolation", "6.5 b", "将图像插值绘制 Interpolate 设为 false", "required", imageStatus,
    imageStatus === "fail" ? `有 ${interpolation.length} 个图像的 Interpolate 未设为 false。`
      : imageStatus === "unverified" ? "有图元部件尚不可读，无法验证其中的图像插值属性。"
        : "可达图元部件的图像均省略了插值属性或设为 false。",
    "归档时将显式的 Interpolate 设为 false。", [...interpolation, ...unreadableGraphics]);
  const objectActions = facts.actions.filter(action => action.scope === "object").map(action => ({ path: action.path, note: action.kind }));
  check("object-actions", "6.3.3 b", "去除图元动作，文档内跳转改为链接注释", objectActions, "有 {n} 个图元带动作（如链接）。", "图元不带动作。", "归档时删除图元动作；其中的文档内跳转改写为链接注释。");
  const external = facts.actions.filter(action => ["URI", "Sound", "Movie"].includes(action.kind)).map(action => ({ path: action.path, note: action.kind }));
  check("external-actions", "6.9 a", "不保留依赖外部资源的动作", external, "有 {n} 个依赖外部资源的动作（网址、声音或影片）。", "没有依赖外部资源的动作。", "归档时删除这些动作，宜在自定义参数中保留摘要（6.9 b）。");
  const loose = facts.annotations.filter(item => !item.fixed || item.blocks).map(item => ({ path: item.path, note: `批注 ${item.id}${item.blocks ? "（外观含页块）" : ""}` }));
  check("annotations", "6.10.1", "注释固化：只读、不缩放、不旋转，外观不嵌页块", loose, "{n} 个注释没有固化。", facts.annotations.length ? "注释都已固化。" : "没有注释。",
    "归档时把 ReadOnly、NoZoom、NoRotate 设为 true 并展开外观中的页块，或把外观合并到页面内容。");
  add("signatures", "6.13", "签名、签章满足条件或去技术化", "required", facts.signatures.length ? "unverified" : "pass",
    facts.signatures.length ? "文件含数字签名。保留签名须有 6.13.1 的外部证据（证书由有资质的 CA 颁发、印章已备案、证书状态服务被认可）；否则须按 6.13.2、6.13.3 去技术化。" : "没有数字签名。",
    "提供外部证据，或把签章外观转为注释或页面内容并删除签名记录。", facts.signatures);
  check("encryption", "6.16", "不使用加密", facts.encryption, "文件使用了加密。", "没有加密。", "归档前解密为明文。");

  // Recommended: clauses written with “宜”, which do not block an archive.
  const omissionStatus = repeated.length ? "fail" : omissionUnverified.length ? "unverified" : "pass";
  add("page-area-omitted", "6.2.3 b", "与文档默认相同的页面设置宜在页面中省略", "recommended", omissionStatus,
    omissionStatus === "fail" ? `${repeated.length} 个页面重复写了省略后仍可继承的默认设置。`
      : omissionStatus === "unverified" ? "部分页内设置或省略后的继承结果无法核对。"
        : "没有可通过继承等效替换的重复页面设置。",
    "仅在省略后完整页面设置一致时省略 Area。", [...repeated, ...omissionUnverified]);
  add("block-depth", "6.2.3 e", "页面块嵌套不超过 3 层", "recommended", facts.deepBlocks.length ? "fail" : "pass",
    facts.deepBlocks.length ? `有 ${facts.deepBlocks.length} 处嵌套超过 3 层。` : "没有超过 3 层的嵌套。", "归档时展开多余的嵌套。", facts.deepBlocks);
  for (const [id, clause, title] of [["layers", "6.2.4", "正文在正文层、背景在背景层，内容流按语义顺序"], ["resource-placement", "6.2.6 a", "颜色空间、字型放公共资源，多媒体、绘制参数放文档资源"],
    ["charset", "6.2.6 d", "字型字符集与 GB 18030 一致"], ["color-profile", "6.3.1 c", "颜色空间带颜色配置文件"], ["paint-attributes", "6.3.3 c–e、6.4、6.6", "去除无用的修饰属性，重复属性注册为绘制参数"],
    ["shared-images", "6.5 a、6.8", "共用图像与矢量图像按使用范围注册"], ["custom-tags", "6.11", "自定义标引保留且内容自包含"]] as const) {
    add(id, clause, title, "recommended", "unverified", "尚未实现自动检查。", "归档处理时按条款整理。");
  }

  // External evidence: decided outside the file.
  add(
    "metadata",
    "6.2.1 b",
    "元数据以自定义元数据存储，名称按 DA/T 46、DA/T 54",
    "external",
    "unverified",
    "元数据名称要按档案元数据方案核对，文件本身不能证明。",
    "由档案系统提供元数据并写入 CustomDatas。"
  );
  add(
    "scope",
    "5.1、5.2",
    "适用场景与处理原则（以“件”为单位、满足 DA/T 47 特性）",
    "external",
    "unverified",
    "取决于档案业务，文件本身不能证明。",
    "由归档方确认。"
  );
  return items;
}

/**
 * @param data - TrueType or OpenType bytes.
 * @returns Table tags of its directory.
 */
function sfntTables(data: Uint8Array): Set<string> {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const tags = new Set<string>();

  if (data.length < 12) {
    return tags;
  }

  const count = view.getUint16(4);

  for (let index = 0; index < count && 12 + index * 16 + 4 <= data.length; index++) {
    tags.add(String.fromCharCode(...data.subarray(12 + index * 16, 12 + index * 16 + 4)));
  }
  return tags;
}
