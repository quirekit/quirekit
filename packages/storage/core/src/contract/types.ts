/** Text shown in the interface: one string for every language, or one entry per locale. */
export type StorageText = string | Readonly<Record<string, string>>;

/** How firmly a storage can promise that a conditional write does not overwrite someone else's change. */
export type StorageWriteGuarantee = "atomic" | "checked" | "none";

/** One setting a storage needs before it can connect. */
export interface StorageField {
  /** Key in the connection record, or in the secret store for secrets. */
  readonly name: string;
  /** Label shown next to the control. */
  readonly label: StorageText;
  /** Control kind. `directory` is filled by the platform's folder picker. */
  readonly type: "text" | "url" | "secret" | "select" | "boolean" | "directory";
  /** Whether the connection cannot be made without it. */
  readonly required?: boolean;
  /** Short explanation below the control. */
  readonly help?: StorageText;
  /** Page that helps to fill in the field, such as where the service creates app passwords. */
  readonly link?: StorageFieldLink;
  /** Example value shown while empty. */
  readonly placeholder?: string;
  /** HTML autofill token, so that password managers can keep a sign-in. Absent turns autofill off. */
  readonly autocomplete?: "username" | "current-password";
  /** Value used for a new connection. */
  readonly defaultValue?: string | boolean;
  /** Choices of a `select`. */
  readonly options?: readonly StorageFieldOption[];
  /** Shows the field only while another field has this value. */
  readonly visibleWhen?: StorageFieldCondition;
}

/** A page shown next to a field. */
export interface StorageFieldLink {
  /** Text of the link. */
  readonly label: StorageText;
  /** Address opened in a new tab. */
  readonly url: string;
}

/** One choice of a `select` field. */
export interface StorageFieldOption {
  /** Stored value. */
  readonly value: string;
  /** Text shown for the choice. */
  readonly label: StorageText;
}

/** Visibility rule between two fields. */
export interface StorageFieldCondition {
  /** Name of the field that decides. */
  readonly field: string;
  /** Value that makes the dependent field visible. */
  readonly equals: string | boolean;
}

/** A kind of storage. Third parties implement this interface; the core package contains none. */
export interface StoragePlugin {
  /** Stable identifier written into connection records. */
  readonly id: string;
  /** Name in the list of storages. */
  readonly name: StorageText;
  /** What the user should know before choosing it, such as who can see the files. */
  readonly description?: StorageText;
  /** Settings from which the host builds a form. */
  readonly fields: readonly StorageField[];
  /**
   * Secrets the plugin obtains and renews itself, such as tokens of an authorization, stored through
   * {@link StorageConnectRequest.storeSecret}. Hosts keep them together with the secrets of `fields`.
   */
  readonly storedSecrets?: readonly string[];
  /**
   * Reports whether this environment can use the storage. Absent means always.
   *
   * @returns Whether the storage can be offered.
   */
  isAvailable?(): boolean;
  /**
   * Opens the storage and confirms it is reachable.
   *
   * @param request - Settings, secrets and network access from the host.
   * @returns A connection whose capabilities are already known.
   */
  connect(request: StorageConnectRequest): Promise<StorageConnection>;
}

/** What testing a connection found out; stored with the connection record. */
export interface StorageVerification {
  /** Guarantee the storage demonstrated, not the one its protocol suggests. */
  readonly conditionalWrite: StorageWriteGuarantee;
  /** Whether creating a file was refused. */
  readonly readOnly: boolean;
}

/** Input of {@link StoragePlugin.connect}. */
export interface StorageConnectRequest {
  /** Settings without secrets. */
  readonly values: Readonly<Record<string, unknown>>;
  /**
   * Reads a secret. Call it for every request, because hosts may return short-lived credentials.
   *
   * @param name - Field name of the secret.
   * @returns The secret, or undefined when none is stored.
   */
  secret(name: string): Promise<string | undefined>;
  /**
   * Keeps a secret the plugin obtained, such as a token from an authorization or its renewal.
   *
   * @param name - One of the plugin's `storedSecrets`.
   * @param value - New secret.
   */
  storeSecret(name: string, value: string): Promise<void>;
  /** The only way out to the network; hosts replace it with a relay or a native client. */
  readonly fetch: typeof fetch;
  /** Whether a user gesture started this call, so that permission prompts may open. */
  readonly interactive: boolean;
  /** Result of an earlier test. Absent means the storage's behaviour is unproven. */
  readonly verified?: StorageVerification;
  /** Whether to find out the real capabilities by writing and deleting a temporary file. */
  readonly verify: boolean;
  /** Cancels connecting. */
  readonly signal?: AbortSignal;
}

/** Options shared by all operations. */
export interface StorageOptions {
  /** Cancels the operation, which then fails with `aborted`. */
  readonly signal?: AbortSignal;
}

/** Options of {@link StorageConnection.list}. */
export interface StorageListOptions extends StorageOptions {
  /** Cursor of the previous page. */
  readonly cursor?: string;
}

/** Options of {@link StorageConnection.remove}. */
export interface StorageRemoveOptions extends StorageOptions {
  /** Required to delete a directory that still has content. */
  readonly recursive?: boolean;
}

/** Options of {@link StorageConnection.read}. */
export interface StorageReadOptions extends StorageOptions {
  /** Receives the loaded byte count and, when known, the total. */
  readonly onProgress?: (loaded: number, total?: number) => void;
}

/** What the caller expects to find at the target before writing. */
export type StorageWriteCondition =
  /** Nothing may exist there yet. */
  | { readonly type: "absent" }
  /** The file must still be this version. */
  | { readonly type: "unchanged"; readonly version: string | undefined }
  /** Replace whatever is there. Use only after the user chose so. */
  | { readonly type: "overwrite" };

/** Options of {@link StorageConnection.write}. */
export interface StorageWriteOptions extends StorageOptions {
  /** Required: there is no implicit overwrite. */
  readonly condition: StorageWriteCondition;
  /** MIME type stored with the file where supported. */
  readonly contentType?: string;
}

/** A file or directory. */
export interface StorageEntry {
  /** Path from the connection root, separated by `/`, without leading or trailing `/`. The root is `""`. */
  readonly path: string;
  /** Last path segment. */
  readonly name: string;
  /** Entry kind. */
  readonly kind: "file" | "directory";
  /** Size in bytes. */
  readonly size?: number;
  /** Modification time in Unix milliseconds. */
  readonly modified?: number;
  /** Opaque version, only ever passed back. Absent for directories and storages without versions. */
  readonly version?: string;
}

/** One page of a directory listing. */
export interface StorageListPage {
  /** Direct children, in the storage's order. */
  readonly entries: readonly StorageEntry[];
  /** Present when another page follows. */
  readonly cursor?: string;
  /** True when the storage cut the listing short and cannot continue it. */
  readonly incomplete?: boolean;
}

/** A file being read. The content can be consumed once. */
export interface StorageFile {
  /** Information from the same response as the content, so the version belongs to these bytes. */
  readonly entry: StorageEntry;
  /** @returns The content as a stream. */
  stream(): ReadableStream<Uint8Array>;
  /** @returns The whole content. */
  bytes(): Promise<Uint8Array>;
}

/** Outcome of a successful write. */
export interface StorageWriteResult {
  /** The written file. Its version is absent if someone changed the file right after the write. */
  readonly entry: StorageEntry;
  /** Protection this write actually had. */
  readonly guarantee: StorageWriteGuarantee;
}

/** Fixed properties of a connection. */
export interface StorageCapabilities {
  /** Protection of conditional writes. */
  readonly conditionalWrite: StorageWriteGuarantee;
  /** Whether a move is one step, or a copy followed by a delete. */
  readonly move: "atomic" | "copy";
  /** Whether directories exist on their own or only as name prefixes. */
  readonly directories: "native" | "virtual";
  /** Whether every change is refused. */
  readonly readOnly: boolean;
  /** Largest file in bytes, when known. */
  readonly maxFileSize?: number;
}

/** Optional ability to report changes. */
export interface StorageWatch {
  /**
   * Listens below a directory.
   *
   * @param path - Directory to observe.
   * @param listener - Receives paths that may have changed.
   * @returns Function that stops listening.
   */
  subscribe(path: string, listener: (paths: readonly string[]) => void): Promise<() => void>;
}

/** Optional access to earlier versions of a file. */
export interface StorageVersions {
  /**
   * @param path - File path.
   * @param options - Paging and cancellation.
   * @returns Versions, newest first.
   */
  list(path: string, options?: StorageListOptions): Promise<StorageListPage>;
  /**
   * @param path - File path.
   * @param version - Version from {@link StorageVersions.list}.
   * @param options - Progress and cancellation.
   * @returns The content of that version.
   */
  read(path: string, version: string, options?: StorageReadOptions): Promise<StorageFile>;
}

/** Options of {@link StorageLinks.create}. */
export interface StorageLinkOptions extends StorageOptions {
  /** Lifetime in milliseconds. */
  readonly expiresIn: number;
}

/** A link that stops working. */
export interface StorageLink {
  /** Address anyone holding it can open. */
  readonly url: string;
  /** Expiry in Unix milliseconds. */
  readonly expiresAt: number;
}

/** Optional ability to hand out expiring links. Not a replacement for permanent image addresses. */
export interface StorageLinks {
  /**
   * @param path - File path.
   * @param options - Lifetime and cancellation.
   * @returns The link.
   */
  create(path: string, options: StorageLinkOptions): Promise<StorageLink>;
}

/** An open storage. All methods fail with `StorageError`. */
export interface StorageConnection {
  /** Fixed properties, known once connected. */
  readonly capabilities: StorageCapabilities;
  /**
   * @param path - Directory path.
   * @param options - Paging and cancellation.
   * @returns One page of direct children.
   */
  list(path: string, options?: StorageListOptions): Promise<StorageListPage>;
  /**
   * @param path - File or directory path.
   * @param options - Cancellation.
   * @returns Current information.
   */
  stat(path: string, options?: StorageOptions): Promise<StorageEntry>;
  /**
   * @param path - File path.
   * @param options - Progress and cancellation.
   * @returns The file with content and matching version.
   */
  read(path: string, options?: StorageReadOptions): Promise<StorageFile>;
  /**
   * Writes a whole file, creating missing parent directories.
   *
   * @param path - File path.
   * @param data - New content.
   * @param options - Required condition, MIME type and cancellation.
   * @returns The written file and the protection the write had.
   */
  write(path: string, data: Uint8Array | Blob, options: StorageWriteOptions): Promise<StorageWriteResult>;
  /**
   * Creates a directory and its parents. An existing directory is left alone.
   *
   * @param path - Directory path.
   * @param options - Cancellation.
   */
  createDirectory(path: string, options?: StorageOptions): Promise<void>;
  /**
   * Moves a file or directory without ever replacing the target.
   *
   * @param from - Current path.
   * @param to - New path.
   * @param options - Cancellation.
   */
  move(from: string, to: string, options?: StorageOptions): Promise<void>;
  /**
   * @param path - File or directory path.
   * @param options - Whether to delete directory content, and cancellation.
   */
  remove(path: string, options?: StorageRemoveOptions): Promise<void>;
  /** Releases watchers and other resources. */
  close(): Promise<void>;
  /** Present when changes can be observed. */
  readonly watch?: StorageWatch;
  /** Present when earlier versions can be read. */
  readonly versions?: StorageVersions;
  /** Present when expiring links can be created. */
  readonly links?: StorageLinks;
}
