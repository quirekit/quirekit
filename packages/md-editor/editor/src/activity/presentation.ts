import { unifiedPatch, versionPeople, type VersionRecord } from "@quirekit/edit-history";
import type { MdEditorLocale } from "../types";
import type { MdVersionRefusal } from "./types";
import { versionLabels } from "./labels";
import { mdVersionSource } from "./read";

/** @param locale - Active document language. @returns Shared navigation, translated labels and row formatting. */
export function mdVersionView(locale: MdEditorLocale) {
  const text = versionLabels[locale];
  const time = new Intl.DateTimeFormat(locale, { month:"short", day:"numeric", hour:"2-digit", minute:"2-digit", hour12:false });
  return {
    text,
    views: [{ value:"records", label:text.records }, { value:"versions", label:text.versions }],
    tabs: [{ value:"preview", label:text.preview }, { value:"compare", label:text.compare }],
    title: (record: VersionRecord) => record.name ?? text.trigger[record.trigger],
    date: (record: VersionRecord) => time.format(new Date(record.createdAt)),
    author: (record: VersionRecord) => { const people = versionPeople(record, locale); return people && ` · ${people}`; },
  };
}

/** @param current - Document snapshot at preview opening. @param stored - Retrieved version. @returns The actual edit that restore would apply. */
export function mdVersionPatch(current: string, stored: string): string {
  return unifiedPatch(current, mdVersionSource(stored));
}

/** @param apply - Host command for the selected version. @returns A translatable refusal, or nothing on success. */
export async function restoreMdVersion(apply: () => Promise<{ ok:boolean; reason?:MdVersionRefusal }>): Promise<MdVersionRefusal | undefined> {
  try {
    const result = await apply();
    return result.ok ? undefined : result.reason ?? "rejected";
  } catch { return "rejected"; }
}
