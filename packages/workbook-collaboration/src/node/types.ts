import type { WorkbookRoomVersionPage } from "../room/versions/types";
import type { WorkbookSnapshot } from "@quirekit/workbook";
import type { WorkbookRoomStore } from "../room/types";

/** Local SQLite authority. Host controls file ownership, backups and process admission. */
export interface SqliteWorkbookRoomStore extends WorkbookRoomStore {
  /** @param id - Stable room identity. @param initial - Immutable workbook baseline.
   * @returns Whether a new room was inserted. An existing baseline is never replaced. */
  create(id: string, initial: WorkbookSnapshot): boolean;
  /** @param id - Existing authorized room. @returns Acquired term, fencing any previous owner. */
  acquire(id: string): number;
  /** @param room - Authorized room. @param before - Exclusive sequence, or undefined for the latest page.
   * @param named - Select only versions with a label. @returns Bounded page in descending sequence order. */
  versions(room: string, before: number | undefined, named: boolean): WorkbookRoomVersionPage;
  /** @param room - Authorized room. @param sequence - Immutable version position. @param name - Label, or null to remove it. */
  nameVersion(room: string, sequence: number, name: string | null): void;
  /** Releases database resources after rooms are drained. */
  close(): void;
}
