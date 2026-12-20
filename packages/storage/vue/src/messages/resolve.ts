import { toStorageError } from "@quirekit/storage";
import { englishMessages } from "./en.js";
import type { StorageMessages } from "./types.js";
import { chineseMessages } from "./zh.js";

/**
 * Chooses the interface texts of a locale.
 *
 * @param locale - BCP 47 locale.
 * @returns Chinese texts for Chinese locales, English otherwise.
 */
export function storageMessages(locale: string): StorageMessages {
  return locale.startsWith("zh") ? chineseMessages : englishMessages;
}

/**
 * Explains a failure to the user.
 *
 * @param error - Value thrown by a storage operation.
 * @param locale - BCP 47 locale.
 * @returns Reason and next step.
 */
export function storageErrorMessage(error: unknown, locale: string): string {
  return storageMessages(locale).errors[toStorageError(error).code];
}

export type { StorageMessages } from "./types.js";
