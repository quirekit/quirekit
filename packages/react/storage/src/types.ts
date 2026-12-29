import type { StorageConnection, StorageEntry } from "@quirekit/storage";
import type {
  StorageConflictChoice, StorageConflictProps as ConflictOptions, StoragePickerProps as PickerOptions,
  StorageSaveProps as SaveOptions, StorageSelection as Selection, createStoragePickerSession
} from "@quirekit/storage/workspace";

export type { StorageConflictChoice, StoragePlace, StorageWorkspace, StoragePickerStart, StorageConnectNotice, StorageLocationDetail,
  StorageSelection, StorageConnectionDraft, StorageRecordStore, StorageDefaultPlaceStore, CreateStorageWorkspaceOptions } from "@quirekit/storage/workspace";

/** Existing direct-connection host policy, supported alongside workspace events. */
export interface StorageDialogProps extends Pick<PickerOptions,"locale" | "busy" | "errorText"> {
  /** Dismiss without publishing. */ onCancel: () => void;
}

/** Existing direct-connection selection. The host already owns the connection. */
export type StorageConnectionSelection = Omit<Selection,"record">;

/** Open or save on one authenticated connection. */
export interface StorageConnectionPickerProps extends StorageDialogProps, Pick<PickerOptions,"mode" | "accept" | "fileName"> {
  /** Owned and closed by the host. */ connection: StorageConnection;
  /** Initial directory relative to the storage root. */ directory?: string;
  /** Called with the validated path and optimistic write condition. */ onSelect: (selection: StorageConnectionSelection) => unknown;
}

/** Shared selection and dismissal events of a workspace-backed task. */
export interface StorageWorkspaceEvents {
  /** Receives the selected connection, path and write condition. */ onSelect: (selection: Selection) => unknown;
  /** User cancelled. */ onClose: () => void;
}

/** Full connection manager or single connection, selected by the source property. */
export type StoragePickerProps = (PickerOptions & StorageWorkspaceEvents) | StorageConnectionPickerProps;

/** Quick save into a known folder. The user can request the full picker without losing their draft name. */
export interface StorageSaveProps extends SaveOptions, StorageWorkspaceEvents {
  /** Request the full picker, carrying the typed name. */ onBrowse: (name: string) => void;
}

/** Resolve a failed write without replacing a newer unseen version. */
export type StorageConflictProps = ConflictOptions & {
  /** Host handler for an explicit action and the original entry. */
  onChoose: (choice: StorageConflictChoice, current: StorageEntry | null) => void;
} & ({ onClose: () => void } | Pick<StorageDialogProps,"onCancel">);

/** Confirm an explicit replacement or removal. */
export interface ConfirmationProps {
  /** Dialog heading. */ title: string;
  /** Consequence of confirming. */ message: string;
  /** Confirmation action. */ action: string;
  /** Decline action. */ cancel: string;
  /** Return to the task. */ onClose: () => void;
  /** Accepted by the user. */ onConfirm: () => void;
}

/** Shared neutral session observed by the mounted React controls. */
export type PickerSession = ReturnType<typeof createStoragePickerSession>;

/** Normalized workspace entry used by the picker. */
export interface PickerViewProps extends PickerOptions, StorageWorkspaceEvents {
  /** The host manages a single connection itself. */ direct?: boolean;
}

/** The child controls read the same owner and current lock as the footer. */
export interface PickerControls extends PickerViewProps {
  /** Session kept alive until dismissal or an identity change. */ session: PickerSession;
  /** Resolved locale, including the host provider. */ locale: string;
  /** Unavailable while a request is pending. */ locked: boolean;
}
