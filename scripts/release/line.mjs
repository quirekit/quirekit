// The license update window is checked against the date a major.minor line was first
// released, so later patches of a line a key covers stay licensed, as the commercial
// license states. `pnpm release:version` records that date in packages/license/release-line.json
// whenever the shared version enters a new line, and the license build reads it.

/**
 * @param {string} version - `major.minor.patch` version, optionally with a pre-release suffix.
 * @returns {string} The `major.minor` release line.
 */
export function releaseLine(version) {
  const match = /^(\d+)\.(\d+)\./u.exec(version);
  if (!match) throw new Error(`Cannot read the release line of ${version}.`);
  return `${match[1]}.${match[2]}`;
}

/**
 * Chooses the date the license check compares with a key's last covered date.
 * @param {string} version - Version being built.
 * @param {{ line: string, since: string } | undefined} record - Recorded first release of a line.
 * @param {string} today - Build date, `YYYY-MM-DD`.
 * @returns {string} First release date of the version's line, or the build date when the line is not recorded.
 */
export function lineDate(version, record, today) {
  return record?.line === releaseLine(version) ? record.since : today;
}

/**
 * Updates the recorded line after a version bump.
 * @param {{ line: string, since: string } | undefined} record - Current record.
 * @param {string} version - New shared version.
 * @param {string} today - Versioning date, `YYYY-MM-DD`.
 * @returns {{ line: string, since: string }} The same record within a line, or a new one starting today.
 */
export function nextLineRecord(record, version, today) {
  const line = releaseLine(version);
  return record?.line === line ? record : { line, since: today };
}
