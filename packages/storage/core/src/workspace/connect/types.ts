import type { StorageFieldValue, StorageReadValue } from "../state/types.js";
import type { StorageConnectionRecord, StoragePlugin, StorageField } from "../../index.js";
import type { StorageConnectionDraft } from "../connections/types.js";

/** Editable state of the connection form. */
export interface ConnectionForm {
  /** Connection being changed, or undefined for a new one. */
  readonly record: StorageConnectionRecord | undefined;
  /** Whether empty secrets keep their stored value. */
  readonly keepsSecrets: boolean;
  /** Selected storage kind. */
  readonly plugin: StorageReadValue<StoragePlugin | undefined>;
  /** Connection name; empty uses a suggestion. */
  readonly label: StorageFieldValue<string>;
  /** Name used while {@link ConnectionForm.label} is empty. */
  readonly suggestion: StorageReadValue<string>;
  /** Entered settings of every field that is not a secret. */
  readonly values: StorageFieldValue<Record<string, unknown>>;
  /** Newly entered secrets. */
  readonly secrets: StorageFieldValue<Record<string, string>>;
  /** Fields that apply to the current settings. */
  readonly fields: StorageReadValue<readonly StorageField[]>;
  /** Whether every required field has a value. */
  readonly complete: StorageReadValue<boolean>;
  /** @param id - Storage kind to switch to; entered settings of the previous kind are dropped. */
  choose(id: string): void;
  /** @returns Settings to test and store. */
  draft(): StorageConnectionDraft;
}
