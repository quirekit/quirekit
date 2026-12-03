import divisionNames from "./divisions.json" with { type: "json" };

// Generated from the 1981–2025 areacodes CSV (CC0-1.0). Keep the latest published name for each code.
// Source: https://github.com/yescallop/areacodes/blob/e2c2b2e1fb4ce1fb76e879aa0b80e229adaf950c/result.csv
// SHA-256: 3958825fc7b97a3d4d9053c67a95d79f424830698c2919824d45ec6092478026

/** Recorded names for current and retired mainland administrative division codes. */
export const workbookDivisionNames: Readonly<Record<string, string | undefined>> = divisionNames;
