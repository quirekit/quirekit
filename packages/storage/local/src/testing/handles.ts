/** File or directory in memory. */
type MemoryEntry = MemoryFile | MemoryDirectory;

/**
 * @param name - Exception name.
 * @returns Exception a browser would throw.
 */
function failure(name: string): DOMException {
  return new DOMException(name, name);
}

let clock = 1_000;

/** Minimal `FileSystemFileHandle`. Content becomes visible on `close`, as in browsers. */
class MemoryFile {
  readonly kind = "file";
  readonly name: string;
  content: Blob = new Blob([]);
  modified = ++clock;

  /** @param name - File name. */
  constructor(name: string) {
    this.name = name;
  }

  /** @returns Snapshot of the file. */
  async getFile(): Promise<File> {
    return new File([this.content], this.name, { lastModified: this.modified });
  }

  /** @param content - Content written by another program. */
  replace(content: Blob): void {
    this.content = content;
    this.modified = ++clock;
  }

  /** @returns Writer that applies its content on close. */
  async createWritable(): Promise<{ write(data: BlobPart): Promise<void>; close(): Promise<void>; abort(): Promise<void> }> {
    const parts: BlobPart[] = [];
    return {
      write: async data => { parts.push(data); },
      close: async () => this.replace(new Blob(parts)),
      abort: async () => {}
    };
  }
}

/** Minimal `FileSystemDirectoryHandle`. */
export class MemoryDirectory {
  readonly kind = "directory";
  readonly name: string;
  readonly children = new Map<string, MemoryEntry>();

  /** @param name - Directory name. */
  constructor(name = "") {
    this.name = name;
  }

  /**
   * @param name - Child name.
   * @param kind - Required kind.
   * @param create - Factory used when the child is missing and may be created.
   * @returns The child.
   */
  private open(name: string, kind: MemoryEntry["kind"], create?: () => MemoryEntry): MemoryEntry {
    const child = this.children.get(name) ?? create?.();
    if (child === undefined) throw failure("NotFoundError");
    if (child.kind !== kind) throw failure("TypeMismatchError");
    this.children.set(name, child);
    return child;
  }

  /**
   * @param name - File name.
   * @param options - Whether to create it.
   * @returns File handle.
   */
  async getFileHandle(name: string, options: { readonly create?: boolean } = {}): Promise<MemoryFile> {
    return this.open(name, "file", options.create ? () => new MemoryFile(name) : undefined) as MemoryFile;
  }

  /**
   * @param name - Directory name.
   * @param options - Whether to create it.
   * @returns Directory handle.
   */
  async getDirectoryHandle(name: string, options: { readonly create?: boolean } = {}): Promise<MemoryDirectory> {
    return this.open(name, "directory", options.create ? () => new MemoryDirectory(name) : undefined) as MemoryDirectory;
  }

  /**
   * @param name - Child name.
   * @param options - Whether to delete content.
   */
  async removeEntry(name: string, options: { readonly recursive?: boolean } = {}): Promise<void> {
    const child = this.children.get(name);
    if (child === undefined) throw failure("NotFoundError");
    if (child.kind === "directory" && child.children.size > 0 && !options.recursive) throw failure("InvalidModificationError");
    this.children.delete(name);
  }

  /** @returns Child handles. */
  async *values(): AsyncGenerator<MemoryEntry> {
    yield* [...this.children.values()];
  }
}
