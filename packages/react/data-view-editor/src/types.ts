import type { QuireKitTheme } from "@quirekit/ui-react";
import type { DataViewInlineProps as InlineContract, createDataTableNavigation, tableSize } from "@quirekit/data-view-editor/controls";
import type { DataField, DataSet, DataView, DataOperation, DataSourceProvider, DataValue, DataViewEmbed, DataViewEditRequest, DataViewSave } from "@quirekit/data-view";

/** Shared portable data and permissions. */
export interface DataViewProps {
  /** Canonical source. */ value: DataViewEmbed;
  /** Only host-provided snapshots may resolve external records. */ provider?: DataSourceProvider;
  /** Host editing permission. */ readOnly?: boolean;
}

/** Local edits are collected for one outer document transaction. */
export interface DataViewWorkspaceProps extends DataViewProps {
  /** Outer save is running. */ busy?: boolean;
  /** Publish the exact original revision and next value. */ onApply: (save: DataViewSave) => void | Promise<void>;
  /** Return without saving. */ onCancel?: () => void;
}

/** Inline changes belong to the parent history. */
export type DataViewInlineProps = DataViewProps & Pick<InlineContract, "commit" | "undo" | "redo">;

/** A typed editor for a single value. */
export interface CellProps {
  /** Field schema. */ field: DataField;
  /** Stable record identity. */ id: string;
  /** Canonical value. */ value: DataValue;
  /** Preserve empty titles as strings. */ primary: boolean;
  /** Input language. */ locale: string;
  /** Omit for read-only projections. */ apply?: ((operation: () => DataOperation) => Promise<boolean>) | undefined;
  /** Roving keyboard navigation in table mode only. */ navigate?: ReturnType<typeof createDataTableNavigation>["navigate"];
  /** Detail forms may edit multi-line, non-primary text. */ multiline?: boolean;
  /** Density inherited from the table or card. */ size?: ReturnType<typeof tableSize>;
}

/** View projection and separate permissions for schema and records. */
export interface ProjectionProps {
  /** Consistent source, including external read-only snapshots. */ data: DataSet;
  /** Displayed projection. */ view: DataView;
  /** Language of controls, independent of data values. */ en: boolean;
  /** Bottom panels in compact containers. */ compact: boolean;
  /** Temporarily or permanently blocked view settings. */ locked: boolean;
  /** Open a schema task next to its original button. */ editField: (id: string, anchor: HTMLElement) => void;
  /** A transactional mutation is in flight. */ pending: boolean;
  /** External source and host permission are independent. */ readOnly: boolean;
  /** A single undoable edit to the view. */ change: (view: DataView) => void;
  /** Allowed only on writable, embedded datasets. */ apply: CellProps["apply"];
}

/** Multi-view table draft owned by an embedding document. */
export interface DataViewDialogProps extends Omit<DataViewProps,"value"> {
  /** Target document for embedded editor dialogs. */ ownerDocument?: Document;
  /** Explicit host locale, otherwise inherited from the editor. */ locale?: string;
  /** Exact original source and conditional commit. */
  request: DataViewEditRequest;
  /** Host theme for the portalled controls, inherited when omitted. */ theme?: QuireKitTheme;
  /** Dismissal follows release or acceptance. */
  onClose: () => void;
}
