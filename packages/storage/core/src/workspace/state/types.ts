/** A writable UI field. An adapter can supply native observable fields. */
export interface StorageFieldValue<T> {
  /** Current field value. */
  value: T;
}

/** Value computed on read without a second mutable copy. */
export type StorageReadValue<T> = Readonly<StorageFieldValue<T>>;

/** Host state primitives used by the storage and document sessions. */
export interface StorageBindings {
  /** @returns A field that starts empty. */
  field<T>(): StorageFieldValue<T | undefined>;
  /** @param initial - Initial field value. @returns A writable field. */
  field<T>(initial: T): StorageFieldValue<T>;
  /** @param initial - Record of form values. @returns Editable fields for the form. */
  form<T extends Record<string, unknown>>(initial: T): StorageFieldValue<T>;
  /** @param read - Getter using current inputs. @returns A derived value. */
  derive<T>(read: () => T): StorageReadValue<T>;
}
