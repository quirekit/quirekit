import { useEffect, useState } from "react";
import { resolveBuiltinClassicEditorMessage as message } from "@quirekit/classic-editor/shared";
import { EditorConfirmDialog, EditorTaskDialog, EditorUIOpenPasswordDialog } from "@quirekit/editor-ui-react";
import { QuireButton, QuireField, QuireInput } from "@quirekit/ui-react";
import type { ClassicFileTarget, ClassicOpenPassword, ClassicPasswordPrompt } from "../types";

/** Question shown while an encrypted file is being opened. */
interface OpenQuestion {
  /** Selected file name. */ fileName: string;
  /** Whether the previous attempt was wrong. */ incorrect: boolean;
  /** Whether a password is being checked. */ checking: boolean;
  /** @param password - Next attempt, or null to cancel. */ answer: (password: string | null) => void;
  /** Cancels the open, also while checking. */ cancel: () => void;
}

/**
 * @param locale - Product language.
 * @returns The prompt to hand to the file reader and the dialog that answers it.
 */
export function useOpenPassword(locale: "en" | "zh-CN"): [ClassicPasswordPrompt, React.ReactNode] {
  const [question, setQuestion] = useState<OpenQuestion>();
  const [prompt] = useState<ClassicPasswordPrompt>(() => ({
    ask: request => new Promise(answer => setQuestion({ ...request, checking: false, answer })),
    checking: () => setQuestion(current => current && { ...current, checking: true }),
    close: () => setQuestion(undefined)
  }));
  useEffect(() => () => question?.cancel(), []); // eslint-disable-line react-hooks/exhaustive-deps
  const dialog = question && <EditorUIOpenPasswordDialog name={question.fileName} allowEmpty busy={question.checking}
    title={message(locale, "documentOpenPasswordTitle")} label={message(locale, "documentOpenPasswordLabel")}
    description={message(locale, "documentOpenPasswordDescription", { name: question.fileName })}
    cancelLabel={message(locale, "documentOpenPasswordCancel")} openLabel={message(locale, "documentOpenPasswordOpen")}
    {...question.incorrect && { error: message(locale, "documentOpenPasswordIncorrect") }}
    onSubmit={password => question.answer(password)}
    onClose={() => question.checking ? question.cancel() : question.answer(null)}/>;
  return [prompt, dialog];
}

/**
 * Sets, replaces or removes the opening password that encrypts later DOCX saves.
 * @param props - Editor, password authority, language, close and completion feedback.
 * @returns The settings dialog, followed by the removal confirmation.
 */
export function PasswordSettings({ editor, password, locale, close, done }: {
  editor: ClassicFileTarget["editor"]; password: ClassicOpenPassword; locale: "en" | "zh-CN";
  close: () => void; done: (title: string) => void;
}) {
  const t = (key: Parameters<typeof message>[1]) => message(locale, key);
  const [locked, setLocked] = useState(() => password.has(editor));
  const [value, setValue] = useState(""), [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false), [removing, setRemoving] = useState(false);
  useEffect(() => password.subscribe(editor, () => setLocked(password.has(editor))), [editor, password]);
  const mismatch = !!confirmation && confirmation !== value;
  const valid = !!value && value === confirmation && !busy;
  /** @param next - New password, or null to remove. @param title - Feedback after the change. */
  async function apply(next: string | null, title: string) {
    if (busy) return;
    setBusy(true);
    try { await password.set(editor, next); close(); done(title); }
    finally { setBusy(false); }
  }
  if (removing) return <EditorConfirmDialog show size="small" busy={busy} destructive
    title={t("documentOpenPasswordRemoveTitle")} message={t("documentOpenPasswordRemoveMessage")}
    cancelLabel={t("documentOpenPasswordCancel")} confirmLabel={t("documentOpenPasswordRemove")}
    onClose={() => setRemoving(false)} onConfirm={() => void apply(null, t("documentOpenPasswordRemoved"))}/>;
  return <EditorTaskDialog show size="small" busy={busy} title={t("documentOpenPasswordSetTitle")}
    description={t(locked ? "documentOpenPasswordChangeDescription" : "documentOpenPasswordSetDescription")}
    onClose={close} onSubmit={() => { if (valid) void apply(value, t("documentOpenPasswordSet")); }}
    footer={<>
      {locked && <QuireButton type="button" variant="text" color="danger" disabled={busy} onClick={() => setRemoving(true)}>{t("documentOpenPasswordRemove")}</QuireButton>}
      <QuireButton type="button" variant="text" disabled={busy} onClick={close}>{t("documentOpenPasswordCancel")}</QuireButton>
      <QuireButton type="submit" color="primary" variant="solid" disabled={!valid}>{t("documentOpenPasswordApply")}</QuireButton>
    </>}>
    <QuireField label={t("documentOpenPasswordNew")} width="100%">{({ controlProps }) =>
      <QuireInput {...controlProps} type="password" autoComplete="new-password" value={value} onValueChange={setValue} disabled={busy} width="100%"/>}</QuireField>
    <QuireField label={t("documentOpenPasswordConfirm")} width="100%" invalid={mismatch} {...mismatch && { errorText: t("documentOpenPasswordMismatch") }}>{({ controlProps }) =>
      <QuireInput {...controlProps} type="password" autoComplete="new-password" value={confirmation} onValueChange={setConfirmation} disabled={busy} width="100%" invalid={mismatch}/>}</QuireField>
  </EditorTaskDialog>;
}

/** Import failure codes of encrypted files and the explanation each one gets. */
const encryptionMessages = {
  "encrypted-document": "documentImportProtected",
  "unsupported-encryption": "documentImportUnsupportedEncryption",
  "invalid-encryption": "documentImportDamagedEncryption",
  "limit-exceeded": "documentImportEncryptionTooLarge",
  "password-required": "documentImportPasswordRequired"
} as const;

/**
 * @param error - Import failure.
 * @param locale - Product language.
 * @returns A failure that tells an unsupported method, a damaged file and a missing prompt apart, or the original.
 */
export function explainEncryptedOpen(error: unknown, locale: "en" | "zh-CN"): unknown {
  const code = error instanceof Error && "code" in error ? String(error.code) : "";
  const key = encryptionMessages[code as keyof typeof encryptionMessages];
  return key ? new Error(message(locale, key), { cause: error }) : error;
}
