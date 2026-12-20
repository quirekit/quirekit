/** First recorded release of a major.minor line. */
export interface ReleaseLineRecord {
  /** `major.minor` line. */ readonly line: string;
  /** First release date of the line, `YYYY-MM-DD`. */ readonly since: string;
}

/**
 * Reads the major.minor release line of a version.
 * @param version - `major.minor.patch` version.
 * @returns The `major.minor` line.
 */
export function releaseLine(version: string): string;

/**
 * Chooses the date the license check compares with a key's last covered date.
 * @param version - Version being built.
 * @param record - Recorded first release of a line.
 * @param today - Build date, `YYYY-MM-DD`.
 * @returns First release date of the version's line, or the build date when the line is not recorded.
 */
export function lineDate(version: string, record: ReleaseLineRecord | undefined, today: string): string;

/**
 * Updates the recorded line after a version bump.
 * @param record - Current record.
 * @param version - New shared version.
 * @param today - Versioning date, `YYYY-MM-DD`.
 * @returns The same record within a line, or a new one starting today.
 */
export function nextLineRecord(record: ReleaseLineRecord | undefined, version: string, today: string): ReleaseLineRecord;
