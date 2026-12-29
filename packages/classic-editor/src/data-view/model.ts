import type {} from "@quirekit/classic-revision-contract";
import { DataView } from "@quirekit/extension-data-view";
import { createDataViewDocxCodec } from "./docx/codec";
import { dataViewLayout } from "./layout";

/** The database entry uses the same name as its editable view in both menus. */
export const classicDataViewLabel = {"zh-CN":"多维表格",en:"Database"} as const;

/** Schema, layout and Word projection shared by the two workspace adapters. */
export const ClassicDataViewModel = DataView.extend({
  /** @returns Static rendering without a mounted authoring dialog. */
  addOptions() { return { open: null, layouts: () => [dataViewLayout()] }; },
  /** @returns The source and a pending insertion or deletion of the whole data view. */
  addAttributes() { return { dataView: { default: null, rendered: false }, wordNodeRevision: { default: null, rendered: false } }; },
  /** @returns Word projection as a native table that restores the block when left unchanged. */
  addDocx() { return createDataViewDocxCodec(); },
  /** @returns A data view is inserted and deleted whole, written as the control Word reads it as. */
  addWordRevisionSockets() {
    return { content: { dataView: { landing: "whole", clause: "17.5.2" } } };
  },
});
