import type { StoredEntry } from "./types";

/** Who changed a room's document last at which version, for the retained part of the log and everything after it. */
export class RoomAuthors {
  private readonly last = new Map<string, { readonly version: number; readonly name: string | undefined }>();

  /** @param entries - Accepted entries in order. @param first - Version the first of them made. */
  add(entries: readonly StoredEntry[], first: number): void {
    entries.forEach((entry, index) => this.last.set(entry.actor, { version: first + index, name: entry.actorName ?? this.last.get(entry.actor)?.name }));
  }

  /** @param version - Version. @returns Everyone who changed the document after it. */
  since(version: number): readonly { readonly id: string; readonly name?: string | undefined }[] {
    return [...this.last].flatMap(([id, change]) => change.version > version ? [{ id, ...(change.name === undefined ? {} : { name: change.name }) }] : []);
  }

  /** The document was replaced; versions start over. */
  clear(): void { this.last.clear(); }
}
