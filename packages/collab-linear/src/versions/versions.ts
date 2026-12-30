import { activityKinds, type ActivityActor, type VersionRecord } from "@quirekit/edit-history";
import { v4 as uuidv4 } from "uuid";
import { systemClock } from "../protocol/clock";
import { jsonDocument, plainJson } from "../protocol/json";
import type { LinearRoom } from "../server/room";
import type { RoomVersionsOptions, SaveVersion } from "./types";

/** Content format of a route C version: the document JSON. */
export const VERSION_FORMAT = "quirekit-linear+json";

/**
 * A room's version history (11.4): whole documents at log versions, saved
 * automatically while the document is edited and by name on request, and
 * restored as a whole replacement under a new generation. Restoring first
 * saves the current document, so nothing on the timeline is lost.
 */
export class RoomVersions {
  private lastAuto: number;

  /** @param room - The room. @param options - Version store, records and automatic interval. */
  constructor(private readonly room: LinearRoom, private readonly options: RoomVersionsOptions) {
    const clock = options.clock ?? systemClock;
    this.lastAuto = clock.now();
    room.onCommit(() => {
      if (clock.now() - this.lastAuto >= (options.autoMs ?? 30 * 60_000)) void this.save({}, "auto").catch(() => undefined);
    });
  }

  /** @param version - Name and author. @returns The saved, or reused, version record. */
  saveNamed(version: SaveVersion): Promise<VersionRecord> { return this.save(version, "named"); }

  /** @param id - Version. @returns Its document JSON for a read-only preview, or null. */
  async preview(id: string): Promise<{ readonly record: VersionRecord; readonly doc: unknown } | null> {
    const read = await this.options.store.read(id);
    if (read === null || read.content.format !== VERSION_FORMAT) return null;
    return { record: read.record, doc: JSON.parse(read.content.value) as unknown };
  }

  /**
   * Restores a version: saves the current document, replaces the room's
   * document with the version under a new generation, which resets every
   * member, and records the restore.
   *
   * @param id - Version to restore.
   * @param actor - Who restores it.
   * @returns The version created for the restored document.
   */
  async restore(id: string, actor?: ActivityActor): Promise<VersionRecord> {
    const version = await this.preview(id);
    if (version === null) throw new Error(`Version ${id} not found`);
    await this.save({ actor }, "auto");
    const generation = await this.room.replace(version.doc, "version-restored");
    const record = await this.options.store.create({ documentId: this.options.documentId, epoch: generation, sequence: 0, trigger: "restore", ...(actor === undefined ? {} : { actor }) },
      { format: VERSION_FORMAT, value: JSON.stringify(plainJson(version.doc)) });
    await this.options.activities?.append([{ documentId: this.options.documentId, epoch: generation, operationId: uuidv4(), actor: actor ?? { id: "system", trust: "verified" },
      source: actor === undefined ? "system" : "human", kind: activityKinds.versionRestore, kindVersion: 1, facts: { version: id, sequence: version.record.sequence } }]);
    return record;
  }

  /** @param generation - The room's generation. @returns Who changed the document since its latest version. */
  private async contributors(generation: string): Promise<ActivityActor[]> {
    const latest = (await this.options.store.list({ documentId: this.options.documentId, limit: 1 })).items[0];
    return this.room.authorsSince(latest?.epoch === generation ? latest.sequence : 0).map((author) => ({ ...author, trust: "verified" }));
  }

  /** @param version - Name and author. @param trigger - Automatic or named. @returns Record. */
  private save(version: SaveVersion, trigger: "auto" | "named"): Promise<VersionRecord> {
    return this.room.exclusive(async ({ generation, version: at, doc }) => {
      if (trigger === "auto") this.lastAuto = (this.options.clock ?? systemClock).now();
      const contributors = await this.contributors(generation);
      return this.options.store.create({ documentId: this.options.documentId, epoch: generation, sequence: at, trigger,
        ...(contributors.length === 0 ? {} : { contributors }), ...(version.name === undefined ? {} : { name: version.name }), ...(version.actor === undefined ? {} : { actor: version.actor }) },
      { format: VERSION_FORMAT, value: JSON.stringify(jsonDocument(doc)) });
    });
  }
}
