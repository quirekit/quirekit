import { parseWorkbookCitizenIdentity } from "./identity";
import type { WorkbookValidationDefinition, WorkbookTextValidationType } from "./types";

/** Column presets stored as text and evaluated independently of presentation. */
export const workbookTextValidationTypes = ["email", "url", "mobile", "citizenId"] as const satisfies readonly WorkbookTextValidationType[];

const domainLabel = /^[A-Za-z\d](?:[A-Za-z\d-]{0,61}[A-Za-z\d])?$/u;
const emailLocal = /^[A-Za-z\d!#$%&'*+/=?^_\x60{|}~-]+(?:\.[A-Za-z\d!#$%&'*+/=?^_\x60{|}~-]+)*$/u;

/** @param type - Configured rule kind. @returns Whether this rule expects literal text. */
export function isWorkbookTextValidationType(type: string | undefined): type is WorkbookTextValidationType {
  return workbookTextValidationTypes.some(kind => kind === type);
}

/** @param domain - ASCII host name. @returns Whether it is a dotted host with valid labels. */
function dottedDomain(domain: string): boolean {
  return domain.length <= 253 && domain.includes(".") && domain.split(".").every(label => domainLabel.test(label));
}

/** @param value - Literal mailbox. @returns A mailto URI for a supported address. */
function emailHref(value: string): string | undefined {
  if (!value.includes("@") || value.length > 254) return;
  const at = value.lastIndexOf("@");
  const local = value.slice(0, at), domain = value.slice(at + 1);
  if (local.length <= 64 && emailLocal.test(local) && dottedDomain(domain)) {
    return "mailto:" + encodeURIComponent(local) + "@" + domain.toLowerCase();
  }
}

/** @param value - Literal URL or bare domain. @returns Normalized HTTP(S) destination without credentials. */
function webHref(value: string): string | undefined {
  if (!value || value.length > 2048 || /^[/?#]/u.test(value) || /[\p{White_Space}\u0000-\u001F\u007F\\]/u.test(value)) return;
  const explicit = /^https?:\/\//iu.test(value);
  if (explicit && /^https?:\/\/\//iu.test(value)) return;
  try {
    const target = new URL(explicit ? value : "https://" + value);
    if (target.username || target.password) return;
    const domain = target.hostname.replace(/\.$/u, "");
    if (dottedDomain(domain) || (explicit && (domain === "localhost" || domain.startsWith("[")))) return target.href;
  } catch { /* Malformed URLs have no link target. */ }
}

/** @param type - Enabled validation kind. @param value - Cell text or computed result.
 * @returns A safe link target for the two link-producing text presets. */
export function workbookTextValidationHref(type: WorkbookValidationDefinition["type"] | undefined, value: unknown): string | undefined {
  if (typeof value !== "string") return;
  if (type === "email") return emailHref(value);
  if (type === "url") return webHref(value);
}

/** @param type - Text preset. @param value - Committed or computed value. @returns Whether the text structure is valid. */
export function matchesWorkbookTextValidation(type: WorkbookTextValidationType, value: unknown): boolean {
  if (typeof value !== "string") return false;
  if (type === "citizenId") return parseWorkbookCitizenIdentity(value) !== undefined;
  if (type === "mobile") return /^(?:\+86)?1[3-9]\d{9}$/u.test(value);
  return workbookTextValidationHref(type, value) !== undefined;
}
