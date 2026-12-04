"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { Download, Mail, Send, Upload } from "lucide-react";
import { ConfirmDialog } from "@/components/ui";
import {
  consultantDate, consultantDocumentIssueLabel, consultantRequest, submitConsultantPdf,
  type ConsultantDocumentIssue,
} from "@/lib/consultant-client";
import { consultantDocumentPath, type ConsultantDocumentKind } from "@/lib/consultant-workflow";
import { useConsultantLocale } from "./consultant-language";
import s from "./consultant.module.css";
import layout from "./consultant-document-workspace.module.css";

type EmailPreview = { to: string; from: string; replyTo: string; subject: string; text: string; filename: string };
type Selection = { kind: ConsultantDocumentKind; termIndex: number; documentId: string; revision: number };
const blockerCopy = {
  CONSULTANT_DOCUMENT_RETURNED_SKP_REQUIRED: "Unggah SKP yang sudah ditandatangani klien sebelum mengirim dokumen berikutnya.",
  CONSULTANT_DOCUMENT_RETURNED_BAP_REQUIRED: "Unggah BAP yang sudah ditandatangani untuk termin ini sebelum mengirim Invoice.",
} as const;

export function ConsultantDocumentDelivery({ id, from, endpoint, selection, issue, blockedBy, disabled, reload, download }: {
  id: string; from?: string; endpoint: string; selection: Selection; issue: ConsultantDocumentIssue | null;
  blockedBy: string | null; disabled: boolean; reload: () => void; download: () => void;
}) {
  const { t, locale } = useConsultantLocale();
  const [preview, setPreview] = useState<EmailPreview | null>(null);
  const [confirm, setConfirm] = useState<"request_signature" | "withdraw_signature" | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [file, setFile] = useState<File>();
  const [checked, setChecked] = useState(false);
  const lock = useRef(false);
  const { kind, termIndex } = selection;
  const skp = kind === "skp";
  const needsReturn = kind !== "invoice";
  const waitingForSignature = Boolean(skp && issue?.requestedAt && !issue?.signedAt);
  const canReturn = needsReturn && !issue?.returnedAt && ["accepted", "uncertain"].includes(issue?.sendStatus ?? "");
  const canSend = (!skp || Boolean(issue?.signedAt))
    && !(blockedBy || issue?.returnedAt || (issue?.sendStatus && issue.sendStatus !== "failed"));
  const blocker = blockedBy === "CONSULTANT_DOCUMENT_RETURNED_SKP_REQUIRED" || blockedBy === "CONSULTANT_DOCUMENT_RETURNED_BAP_REQUIRED"
    ? blockerCopy[blockedBy] : null;

  async function run(operation: () => Promise<void>) {
    if (disabled || lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    try { await operation(); }
    catch (e) { setError(e instanceof Error ? e.message : "Dokumen belum dapat diproses."); }
    finally { setBusy(false); lock.current = false; }
  }

  function reviewEmail() {
    void run(async () => {
      const params = new URLSearchParams({ view: "email", kind, locale });
      if (termIndex) params.set("term", String(termIndex));
      setPreview(await consultantRequest<EmailPreview>(`${endpoint}?${params}`, undefined, "GET"));
    });
  }

  function send() {
    if (!preview) return;
    void run(async () => {
      const result = await consultantRequest<ConsultantDocumentIssue>(endpoint, { ...selection, action: "send", locale, recipient: preview.to });
      setPreview(null);
      if (result?.sendStatus === "accepted") setMessage("Dokumen diterima penyedia email.");
      reload();
    });
  }

  function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file || !checked) return;
    if (file.size > 4_000_000) { setError("Ukuran PDF maksimal 4 MB."); return; }
    void run(async () => {
      const params = new URLSearchParams({ kind, documentId: selection.documentId, termIndex: String(termIndex),
        revision: String(selection.revision), confirmed: "1" });
      await submitConsultantPdf(`${endpoint}?${params}`, file);
      setFile(undefined);
      setChecked(false);
      setMessage("PDF yang dikembalikan klien tersimpan.");
      reload();
    });
  }

  return <section className={s.panel} aria-labelledby="document-delivery-title">
    <div className={s.heading}>
      <div>
        <h2 id="document-delivery-title">{t("Pengiriman dokumen")}</h2>
        <p className={s.muted}>{t(issue ? consultantDocumentIssueLabel(issue, needsReturn) : "Draf tersimpan")}</p>
      </div>
      {issue && <button type="button" className={s.button} onClick={download} disabled={disabled || busy}>
        <Download size={16} aria-hidden="true" />{t("Unduh PDF")}
      </button>}
    </div>
    {issue?.recipient && <p className={s.muted}>{t("Penerima {0}", [issue.recipient])}
      {issue.sentAt && ` · ${consultantDate(issue.sentAt, locale)}`}</p>}
    {error && <p role="alert" className={s.error}>{t(error)}</p>}
    {message && <p role="status" className={s.success}>{t(message)}</p>}
    {skp && !issue && <button type="button" className={s.primary} disabled={disabled || busy} onClick={() => setConfirm("request_signature")}>
      {t("Ajukan tanda tangan SKP")}
    </button>}
    {waitingForSignature && <div className={s.actions}>
      <button type="button" className={s.button} onClick={reload} disabled={busy}>{t("Perbarui status")}</button>
      <button type="button" className={s.button} onClick={() => setConfirm("withdraw_signature")} disabled={busy}>
        {t("Tarik pengajuan")}
      </button>
    </div>}
    {blocker && <div className={layout.documentNotice}>
      <p>{t(blocker)}</p>
      <Link className={s.button} href={blockedBy === "CONSULTANT_DOCUMENT_RETURNED_SKP_REQUIRED"
        ? consultantDocumentPath(id, "skp", undefined, from) : consultantDocumentPath(id, "bap", termIndex, from)}>
        {t(blockedBy === "CONSULTANT_DOCUMENT_RETURNED_SKP_REQUIRED" ? "Buka SKP" : "Buka BAP")}
      </Link>
    </div>}
    {canSend && !preview && <button type="button" className={s.primary} disabled={disabled || busy} onClick={reviewEmail}>
      <Mail size={16} aria-hidden="true" />{t("Tinjau email")}
    </button>}
    {issue?.sendStatus === "uncertain" && <p className={s.notice}>{t("Periksa riwayat pengiriman di Resend sebelum mengambil tindakan lanjutan.")}</p>}
    {issue?.sendStatus === "sending" && <button type="button" className={s.button} onClick={reload} disabled={busy}>{t("Perbarui status")}</button>}
    {preview && <div className={layout.emailPreview}>
      <dl>
        <div><dt>{t("Dari")}</dt><dd>{preview.from}</dd></div>
        <div><dt>{t("Kepada")}</dt><dd>{preview.to}</dd></div>
        <div><dt>{t("Balasan ke")}</dt><dd>{preview.replyTo}</dd></div>
        <div><dt>{t("Subjek email")}</dt><dd>{preview.subject}</dd></div>
        <div><dt>{t("Lampiran")}</dt><dd>{preview.filename}</dd></div>
      </dl>
      <p className={layout.emailText}>{preview.text}</p>
      <div className={s.actions}>
        <button type="button" className={s.primary} disabled={disabled || busy} onClick={send}>
          <Send size={16} aria-hidden="true" />{t(busy ? "Mengirim…" : "Kirim ke klien")}
        </button>
        <button type="button" className={s.button} disabled={busy} onClick={() => setPreview(null)}>{t("Batal")}</button>
      </div>
    </div>}
    {canReturn && <form className={layout.uploadForm} onSubmit={upload}>
      <label className={s.field}>{t("PDF yang ditandatangani klien")}
        <input type="file" accept="application/pdf,.pdf" disabled={busy}
          onChange={event => { setFile(event.target.files?.[0]); setChecked(false); }} />
      </label>
      <label className={layout.uploadCheck}>
        <input type="checkbox" checked={checked} disabled={!file || busy} onChange={event => setChecked(event.target.checked)} />
        {t(skp ? "Saya sudah memeriksa nomor SKP dan tanda tangan kedua pihak."
          : "Saya sudah memeriksa nomor BAP dan tanda tangan konsultan serta klien.")}
      </label>
      <button type="submit" className={s.primary} disabled={!file || !checked || busy || disabled}>
        <Upload size={16} aria-hidden="true" />{t("Simpan PDF bertanda tangan")}
      </button>
    </form>}
    <ConfirmDialog open={Boolean(confirm)} onClose={() => setConfirm(null)} loading={busy} variant="info"
      title={t(confirm === "withdraw_signature" ? "Tarik pengajuan SKP?" : "Ajukan tanda tangan SKP?")}
      description={t(confirm === "withdraw_signature" ? "Draf akan dapat diedit kembali."
        : "Admin akan meninjau versi SKP yang tersimpan sebelum menandatanganinya.")}
      cancelLabel={t("Batal")} confirmLabel={t(confirm === "withdraw_signature" ? "Tarik pengajuan" : "Ajukan")}
      onConfirm={() => run(async () => {
        await consultantRequest(endpoint, { ...selection, action: confirm });
        setConfirm(null);
        reload();
      })} />
  </section>;
}
