import type { QuireKitMenuEntry } from "@quirekit/ui";
import type { FlowchartEditorState } from "@quirekit/flowchart-x6";

/**
 * Whole-diagram actions behind the leading menu button. The blank diagram lives in the template gallery, saving to the
 * library happens inside the library window, and export formats share one submenu.
 * @param state - Document permissions and selection.
 * @returns Menu entries, keeping export and library browsing available in read-only mode.
 */
export function flowFileItems(state: FlowchartEditorState): readonly QuireKitMenuEntry[] {
  const authoring = state.readOnly || state.presenting;
  return [
    { value: "open-source", label: "打开流程图…", icon: "fileInput", disabled: authoring || state.composing },
    { value: "templates", label: "使用模板…", icon: "layoutDashboard", disabled: authoring },
    { value: "library", label: "图形库…", icon: "folderOpen" },
    { value: "drawing", label: "绘制风格", icon: "edit", kind: "submenu", disabled: authoring || state.composing, children: [
      { value: "drawing-styles", label: "绘制风格", kind: "radio-group", selectedValue: `drawing-${state.drawing}`, children: [
        { value: "drawing-standard", label: "标准线条" }, { value: "drawing-sketch", label: "轻手绘" }, { value: "drawing-pencil", label: "铅笔排线" },
      ] },
    ] },
    { value: "playback", label: "演示…", icon: "play" },
    { value: "sep-export", label: "", kind: "separator" },
    { value: "export", label: "导出", icon: "fileOutput", kind: "submenu", children: [
      { value: "export-png", label: "图片…", fileKind: "image", suffix: ".png" },
      { value: "export-svg", label: "矢量图…", fileKind: "image", suffix: ".svg" },
      { value: "export-json", label: "源文件", fileKind: "code", suffix: ".json" },
    ] },
    { value: "page-setup", label: "页面与打印…", description: "预览分页、下载 PDF 或打印", icon: "printer" },
  ];
}
