import { describe, expect, it } from "vitest";
import { resolveBuiltinClassicEditorMessage } from "@classic/localization";
import type { ClassicEditorDocumentServiceReportDetail } from "@classic/service";
import { formatDocumentServiceFeedbackForClipboard } from "./clipboard";
import type { ClassicEditorFeedbackMessageResolver } from "./model";
import { createDocumentServiceErrorFeedback, createDocumentServiceReportFeedback } from "./model";

const message: ClassicEditorFeedbackMessageResolver = (key, parameters) =>
  resolveBuiltinClassicEditorMessage("zh-CN", key, parameters);

const englishMessage: ClassicEditorFeedbackMessageResolver = (key, parameters) =>
  resolveBuiltinClassicEditorMessage("en", key, parameters);

const cleanReport: ClassicEditorDocumentServiceReportDetail = {
  operation: "import", serviceId: "docx", fileName: "document.docx", warnings: [], diagnostics: []
};

const importContribution = {
  kind: "document-service", id: "docx.import", menuId: "import", menuLabel: "导入",
  label: "Word 文档", service: "docx", operation: "import"
} as const;

describe("document-service feedback model", () => {
  it("treats preservation and internal repairs as a routine receipt", () => {
    const report = {
      ...cleanReport,
      warnings: [{ code: "INFERRED_IMAGE_CONTENT_TYPE", message: "Used inferred MIME type.", impact: "none" }],
      diagnostics: [{
        code: "drawing-identity-remapped", path: "document.body[0]", message: "Assigned an independent identity.",
        severity: "info", disposition: "approximated"
      }]
    } satisfies ClassicEditorDocumentServiceReportDetail;

    for (const [resolve, title] of [[message, "导入完成"], [englishMessage, "Import completed"]] as const) {
      const result = createDocumentServiceReportFeedback(report, resolve);
      expect(result).toMatchObject({ title, tone: "success", issues: [] });
      expect(result.items).toEqual([]);
    }
  });

  it("explains unlinked controls once without exposing their text or hiding unrelated warnings", () => {
    const diagnostic = { code: "word-parameter-unlinked", severity: "warning", message: "private text" } as const;
    const report = { ...cleanReport, diagnostics: [diagnostic, diagnostic] };
    const result = createDocumentServiceReportFeedback(report, message);
    expect(result).toMatchObject({ title: "有 2 处控件未关联参数", tone: "warning" });
    expect(result.issues).toHaveLength(1);
    expect(result.issues[0]?.description).toContain("转为参数");
    expect(JSON.stringify(result.issues)).not.toContain("private text");
    expect(result.items).toHaveLength(2);
    const other = { ...diagnostic, code: "word-parameter-invalid" };
    const mixed = createDocumentServiceReportFeedback({ ...report, diagnostics: [other, diagnostic] }, englishMessage);
    expect(mixed.issues.map(issue => issue.title)).toEqual(["Unlinked controls (1)", "Check the file contents"]);
    expect(mixed.issues[0]?.description).toContain("Convert to parameter");
  });

  it("shows one explanation per effect and retains every affecting record for copying", () => {
    const diagnostics = Array.from({ length: 400 }, (_, index) => ({
      code: "DRAWING_APPEARANCE_PRESERVED", path: `document.body[${index}]`, message: "Double line.",
      impact: "appearance", severity: "warning", disposition: "approximated",
      ...(index === 4 ? { position: 17 } : index === 8 ? { position: 30 } : {})
    }) satisfies ClassicEditorDocumentServiceReportDetail["diagnostics"][number]);
    const result = createDocumentServiceReportFeedback({ ...cleanReport, diagnostics }, message);

    expect(result).toMatchObject({ tone: "info", title: "部分样式显示有差异" });
    expect(result.issues).toEqual([{
      impact: "appearance", position: 17,
      title: "部分样式显示有差异",
      description: message("documentResultAppearanceDetail")
    }]);
    const copied = formatDocumentServiceFeedbackForClipboard(result);
    expect(copied).toContain("items: 400");
    expect(copied).toContain("[1] DRAWING_APPEARANCE_PRESERVED\npath: document.body[0]");
    expect(copied).toContain("[400] DRAWING_APPEARANCE_PRESERVED\npath: document.body[399]");
    expect(copied).toContain("severity: warning\ndisposition: approximated\nmessage: Double line.");
  });

  it("counts the changes a file could not store by kind", () => {
    const degraded = (revisionKind: "insertion" | "move") => ({
      code: "word-revision-degraded", message: "Settled.", impact: "revision", revisionKind,
      severity: "error", disposition: "approximated"
    }) satisfies ClassicEditorDocumentServiceReportDetail["diagnostics"][number];
    const diagnostics = [degraded("move"), degraded("insertion"), degraded("insertion")];
    const report = { ...cleanReport, operation: "export" as const, diagnostics };
    const chinese = createDocumentServiceReportFeedback(report, message);
    expect(chinese).toMatchObject({ tone: "warning", title: "有 3 处修订没能写进这个文件" });
    expect(chinese.issues[0]?.description).toMatch(/^插入 2 处、移动 1 处。这些地方已按现在的样子保存/u);
    expect(createDocumentServiceReportFeedback(report, englishMessage).issues[0]?.description)
      .toMatch(/^They are insertions: 2, moves: 1\. /u);
  });

  it("tells that the imprint may move without calling it a loss", () => {
    const result = createDocumentServiceReportFeedback({ ...cleanReport, operation: "export", diagnostics: [{
      code: "export-imprint-unplaced", message: "Started on an even page.", impact: "imprint", severity: "error", disposition: "approximated"
    }] }, message);
    expect(result).toMatchObject({ tone: "info", title: "版记的位置可能与窗口里不同" });
    expect(result.issues[0]?.description).toContain("重新打开后仍会自动排版");
  });

  it("leaves routine preservation notes out of the technical report", () => {
    const result = createDocumentServiceReportFeedback({
      ...cleanReport,
      warnings: [{ code: "DOCX_OBJECT_PREVIEW_UNAVAILABLE", message: "No package preview.", impact: "media" }],
      diagnostics: [{ code: "word-inline-content-control-preserved", path: "document.body[4]", message: "Preserved a content control.",
        severity: "info", disposition: "preserved" }]
    }, message);
    expect(result).toMatchObject({ tone: "warning", title: "部分图像或预览不可用" });
    expect(result.items.map(item => item.code)).toEqual(["DOCX_OBJECT_PREVIEW_UNAVAILABLE"]);
  });

  it("puts content and media loss first and retains unrecognized warnings for review", () => {
    const result = createDocumentServiceReportFeedback({
      ...cleanReport,
      warnings: [{ code: "unknown-package-warning", message: "Unknown producer signal." }],
      diagnostics: [{
        code: "double-line", message: "Style approximation.", impact: "appearance"
      }, {
        code: "missing-picture", message: "Resource unavailable.", impact: "media"
      }, {
        code: "dropped", message: "Some content was rejected.", disposition: "rejected", severity: "warning"
      }]
    }, message);
    expect(result).toMatchObject({ tone: "warning", title: "部分内容未能完整保留" });
    expect(result.issues.map(({ impact }) => impact)).toEqual(["content", "media", "review", "appearance"]);

    const unknown = createDocumentServiceReportFeedback({
      ...cleanReport, warnings: [{ code: "unknown-package-warning", message: "Unknown producer signal." }]
    }, englishMessage);
    expect(unknown).toMatchObject({ tone: "warning", title: "Check the file contents" });
  });

  it("reserves the error state for a failed operation", () => {
    const completed = createDocumentServiceReportFeedback({
      ...cleanReport,
      diagnostics: [{ code: "paragraph-dropped", message: "Paragraph rejected.", severity: "error", disposition: "rejected" }]
    }, message);
    expect(completed).toMatchObject({ tone: "warning", title: "部分内容未能完整保留" });

    const error = Object.assign(new Error("Invalid file container."), { code: "invalid-cfb" });
    const failure = createDocumentServiceErrorFeedback({
      contribution: importContribution, fileName: "broken.docx", error
    }, message, "Word 文档");
    expect(failure).toMatchObject({
      tone: "error", title: "无法打开文件", summary: "broken.docx",
      description: message("documentImportUnreadable"),
      recovery: importContribution, issues: [],
      items: [{ code: "invalid-cfb", message: "Invalid file container." }]
    });
  });

  it("gives downloads and export failures distinct descriptions", () => {
    const report = { ...cleanReport, operation: "export" } as const;
    expect(createDocumentServiceReportFeedback(report, englishMessage)).toMatchObject({ title: "Export completed" });
    expect(createDocumentServiceReportFeedback(report, englishMessage, true)).toMatchObject({
      tone: "success", title: "Download started", issues: []
    });

    const error = new RangeError("Internal drawing placement error.");
    const failure = createDocumentServiceErrorFeedback({
      contribution: { ...importContribution, operation: "export" }, error
    }, englishMessage, "Word document");
    expect(failure).toMatchObject({
      tone: "error", summary: "Word document", description: englishMessage("documentExportTryAgain"),
      recovery: { operation: "export" }, items: [{ code: "RangeError", message: error.message }]
    });
  });
});
