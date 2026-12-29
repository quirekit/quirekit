import type { QuireJSONContent } from "@quirekit/core";
import { docx } from "@quirekit/lit-docx-contract";
import { dataViewDocxTag, projectDataView, recoverDataView } from "./projection";
import { dataViewDocxRevisionServiceKey } from "./types";

/** Content and mark types of the Classic document model. */
type ModelMark = NonNullable<QuireJSONContent["marks"]>[number];

/** @returns Word projection of the dataView block: a native table that restores the block when left unchanged. */
export function createDataViewDocxCodec() {
  return docx.codec.node<QuireJSONContent, ModelMark>({ id: "dataView.document", modelType: "dataView",
    export: { convert: ({ node, docx: api, report, resolveService }) => {
      const block = projectDataView(node.attrs?.dataView, api, report);
      return [resolveService(dataViewDocxRevisionServiceKey)?.exportBlock(node, block) ?? block];
    } },
    import: { from: docx.roundTrip.matchTag(dataViewDocxTag), childContentKind: "block", creates: ["dataView", "paragraph", "wordTable"],
      convert: ({ node, path, docx: api, convertChildren, report, resolveService }) => {
        const dataView = recoverDataView(node, api);
        let converted: ReturnType<typeof convertChildren> | undefined;
        const content = () => converted ??= convertChildren(node.children ?? []);
        // A change on only part of the content opens the block as the Word content it is.
        const revision = dataView ? resolveService(dataViewDocxRevisionServiceKey)?.importAttrs(node, content, path) : undefined;
        if (revision === null) return content();
        if (dataView) return [{ type: "dataView", attrs: { dataView, ...revision } }];
        report({ code: "data-view-source-unavailable", severity: "warning", disposition: "approximated",
          message: "多维表格的恢复信息缺失、无效或表格内容已修改；保留当前 Word 内容。" });
        return content();
      } },
    capabilities: { fields: ["dataView", "wordNodeRevision"] }
  });
}
