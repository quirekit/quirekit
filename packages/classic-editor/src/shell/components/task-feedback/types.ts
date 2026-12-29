import type { projectClassicTaskNotice } from "./notice";

/** Current actionable task projected for either native shell. */
export type ClassicTaskNotice = ReturnType<typeof projectClassicTaskNotice>;
