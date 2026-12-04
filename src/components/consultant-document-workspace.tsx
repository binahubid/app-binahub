"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, Download, Plus, Save, Trash2 } from "lucide-react";
import {
  consultantDate, consultantMoney, consultantRequest, downloadConsultantFile,
  type ConsultantDocumentIssue, type ConsultantDocumentStatus, type ConsultantPaymentTerm,
} from "@/lib/consultant-client";
import { consultantDocumentPath, documentsDestination, workUrl, type ConsultantDocumentKind } from "@/lib/consultant-workflow";
import { ConsultantPending, useConsultantData } from "./consultant-data";
import { ConsultantDocumentDelivery } from "./consultant-document-delivery";
import { useConsultantLocale } from "./consultant-language";
import s from "./consultant.module.css";
import layout from "./consultant-document-workspace.module.css";

const headings = {
  skp: { label: "SKP", title: "Surat Konfirmasi Pekerjaan", description: "Tetapkan jadwal pembayaran dan isi rekening yang akan tercantum di Invoice." },
  bap: { label: "BAP", title: "Berita Acara Serah Terima Pekerjaan", description: "Catat hasil pekerjaan yang telah diterima klien untuk termin ini." },
  invoice: { label: "Invoice", title: "Invoice", description: "Periksa rincian tagihan dan tanggal jatuh tempo dari SKP." },
} as const;
type Term = ConsultantPaymentTerm;
type Item = { description: string; quantity: number; unitPriceIdr: number };
type Fields = {
  title: string; number: string; issuedOn: string; issuedPlace: string;
  clientName: string; clientRole: string; clientCompany: string; clientAddress: string;
  senderName: string; senderRole: string; senderDomicile?: string; senderCaption: string; clientCaption: string;
  purchaseOrder: string; paymentInstructions: string; wording: string;
  bankName?: string; bankAccountHolder?: string; bankAccountNumber?: string;
  terms: Term[]; items: Item[];
};
type Saved = ConsultantDocumentStatus;
type Editor = {
  kind: ConsultantDocumentKind; proposalId: string; proposalRevision: number; workspaceVersion: number; skpRevision: number | null;
  company: string; total: number; selectedTerm: number | null; term?: Term; availableTerms: (Term & { index: number })[];
  hasSkp: boolean; fields: Fields; saved: Saved | null;
  delivery?: { available: boolean; issue: ConsultantDocumentIssue | null; blockedBy: string | null };
};

export function ConsultantDocumentWorkspace({ id, kind, from, initialTerm }: {
  id: string; kind: ConsultantDocumentKind; from?: string; initialTerm?: number;
}) {
  const { t } = useConsultantLocale();
  const [term, setTerm] = useState(initialTerm);
  const endpoint = `/api/konsultan/${encodeURIComponent(id)}/documents`;
  const route = `${endpoint}?kind=${kind}${term ? "&term=" + term : ""}`;
  const editor = useConsultantData<Editor>(route);
  const documentsUrl = workUrl(id, documentsDestination, from);
  const { label, title, description } = headings[kind];

  function chooseTerm(index: number) {
    setTerm(index);
    window.history.replaceState(null, "", consultantDocumentPath(id, kind, index, from));
  }

  return <div className={layout.workspace}>
    <header className={layout.header}>
      <Link className={s.back} href={documentsUrl}>
        <ArrowLeft size={16} aria-hidden="true" />{t("Kembali ke Dokumen")}
      </Link>
      <h1>{kind !== "invoice" && t(label) + " · "}{t(title)}</h1>
      <p className={s.muted}>{t(description)}</p>
      {editor.data && <p className={layout.documentCompany}>{editor.data.company}</p>}
    </header>
    {editor.error && <div className={s.panel}><p className={s.error} role="alert">{t(editor.error)}</p>
      <button type="button" className={s.button} onClick={editor.reload}>{t("Coba lagi")}</button>
    </div>}
    {!editor.data && !editor.error && <ConsultantPending />}
    {editor.data && editor.data.selectedTerm === null && <section className={s.panel}>
      <p>{t(editor.data.hasSkp ? "Belum ada termin setelah pekerjaan diterima yang memerlukan BAP." : "Simpan SKP dan termin pembayaran sebelum membuat dokumen ini.")}</p>
      <Link className={s.button} href={documentsUrl}>{t("Lihat dokumen")}</Link>
    </section>}
    {editor.data && editor.data.selectedTerm !== null && <DocumentForm
      key={`${editor.data.proposalId}:${editor.data.selectedTerm}:${editor.data.workspaceVersion}:${editor.data.skpRevision}:${editor.data.saved?.revision}`}
      id={id} from={from} editor={editor.data} endpoint={endpoint} onTerm={chooseTerm} reload={editor.reload} />}
  </div>;
}

function DocumentForm({ id, from, editor, endpoint, onTerm, reload }: {
  id: string; from?: string; editor: Editor; endpoint: string; onTerm: (term: number) => void; reload: () => void;
}) {
  const { locale, t } = useConsultantLocale();
  const { kind, term, availableTerms } = editor;
  const [fields, setFields] = useState(editor.fields);
  const [initial, setInitial] = useState(editor.fields);
  const [saved, setSaved] = useState(editor.saved);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const lock = useRef(false);
  const dirty = fields !== initial;
  const skp = kind === "skp";
  const invoice = kind === "invoice";
  const delivery = editor.delivery;
  const locked = Boolean(delivery?.issue);
  const set = <K extends keyof Fields>(key: K, value: Fields[K]) => setFields(old => ({ ...old, [key]: value }));
  const textField = (key: Exclude<keyof Fields, "terms" | "items">, label: string, opts: {
    required?: boolean; type?: string; max?: number; numeric?: boolean; readOnly?: boolean;
  } = {}) => (
    <label className={s.field}>{t(label)}
      <input value={fields[key] ?? ""} onChange={e => set(key, e.target.value)} type={opts.type ?? "text"} readOnly={opts.readOnly}
        inputMode={opts.numeric ? "numeric" : undefined} pattern={opts.numeric ? "[0-9\\s\\-]*" : undefined}
        required={opts.required} maxLength={opts.max ?? 200} />
    </label>
  );
  const updateTerm = (index: number, patch: Partial<Term>) =>
    set("terms", fields.terms.map((term, i) => i === index ? { ...term, ...patch } : term));
  const updateItem = (index: number, patch: Partial<Item>) =>
    set("items", fields.items.map((item, i) => i === index ? { ...item, ...patch } : item));
  const sum = skp ? fields.terms.reduce((total, item) => total + item.amountIdr, 0)
    : fields.items.reduce((total, item) => total + item.quantity * item.unitPriceIdr, 0);
  const expected = term?.amountIdr ?? editor.total;
  const incorrectTotal = (skp || invoice) && sum !== expected;

  async function run(action: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    try { await action(); }
    catch (e) { setError(e instanceof Error ? e.message : "Draf belum dapat diproses."); }
    finally { setBusy(false); lock.current = false; }
  }
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (locked) return;
    void run(async () => {
      const record = await consultantRequest<Saved>(endpoint, {
        kind, termIndex: editor.selectedTerm, proposalId: editor.proposalId, workspaceVersion: editor.workspaceVersion,
        revision: saved?.revision ?? 0, skpRevision: editor.skpRevision, fields,
      });
      setSaved(record);
      setInitial(fields);
      setMessage("Draf tersimpan.");
      if (delivery?.available) reload();
    });
  }
  function download() {
    const query = new URLSearchParams({ kind, format: "pdf" });
    if (editor.selectedTerm) query.set("term", String(editor.selectedTerm));
    void run(async () => {
      await downloadConsultantFile(`${endpoint}?${query}`, `Draf-${headings[kind].label}.pdf`);
      setMessage("PDF draf diunduh.");
    });
  }

  return <>
  {saved?.id && delivery?.available && !saved.stale && editor.selectedTerm !== null &&
    <ConsultantDocumentDelivery id={id} from={from} endpoint={endpoint}
      selection={{ kind, termIndex: editor.selectedTerm, documentId: saved.id, revision: saved.revision }}
      issue={delivery.issue} blockedBy={delivery.blockedBy} disabled={dirty || busy}
      reload={reload} download={download} />}
  <form className={layout.form} onSubmit={save}>
    <div className={layout.context}>
      <div><p className={s.muted}>{t(skp ? "Nilai proposal yang disepakati" : "Nilai termin dari SKP")}</p>
        <strong className={layout.amount}>{consultantMoney(expected)}</strong></div>
      {!skp && <label className={s.field}>{t("Termin pembayaran")}
        <select value={editor.selectedTerm ?? ""} disabled={busy || dirty} onChange={e => onTerm(Number(e.target.value))}>
          {availableTerms.map(item => <option key={item.index} value={item.index}>{item.name} · {consultantMoney(item.amountIdr)}</option>)}
        </select>
      </label>}
      {invoice && term && <p>{t("Jatuh tempo")} <strong>{new Intl.DateTimeFormat(locale === "en" ? "en" : "id", {
        dateStyle: "medium", timeZone: "UTC",
      }).format(new Date(term.dueOn + "T00:00:00Z"))}</strong></p>}
    </div>
    {saved?.stale && <p className={s.notice} role="status">{t("SKP sudah berubah. Tinjau nilai dan rincian, lalu simpan ulang draf ini.")}</p>}
    <fieldset className={layout.fieldset} disabled={busy || locked} hidden={locked}>
      <section className={s.panel}>
        <h2>{t("Rincian dokumen")}</h2>
        <div className={layout.fields}>
          {textField("title", "Judul dokumen", { required: true, max: 250 })}
          {textField("number", "Nomor dokumen", { required: true, max: 80 })}
          {textField("issuedOn", "Tanggal dokumen", { required: true, type: "date" })}
          {textField("issuedPlace", "Kota penerbitan")}
          {textField("purchaseOrder", "Nomor PO (opsional)", { max: 400 })}
        </div>
      </section>
      <section className={s.panel}>
        <h2>{t("Pihak dalam dokumen")}</h2>
        <div className={layout.fields}>
          {textField("clientName", "Nama perwakilan klien", { required: true })}
          {textField("clientCompany", "Perusahaan klien", { required: true })}
          {textField("clientRole", "Jabatan perwakilan klien", { max: 400 })}
          {textField("clientAddress", kind === "bap" ? "Kedudukan klien" : "Alamat klien", { max: 400 })}
          {textField("senderName", "Nama penanda tangan BinaHub", { required: true, readOnly: skp })}
          {textField("senderRole", "Jabatan penanda tangan BinaHub", { max: 400, readOnly: skp })}
          {kind === "bap" && textField("senderDomicile", "Kedudukan BinaHub", { max: 400 })}
          {textField("senderCaption", "Label tanda tangan BinaHub", { required: true })}
          {!invoice && textField("clientCaption", "Label tanda tangan klien", { required: kind === "bap" })}
        </div>
      </section>
      {skp && <section className={s.panel}>
        <div className={s.heading}>
          <h2>{t("Termin pembayaran")}</h2>
          <button type="button" className={s.button} disabled={fields.terms.length >= 12}
            onClick={() => set("terms", [...fields.terms, { name: "", amountIdr: Math.max(0, expected - sum), dueOn: "", basis: "after_delivery" }])}>
            <Plus size={15} aria-hidden="true" />{t("Tambah termin")}
          </button>
        </div>
        {fields.terms.map((item, index) => <div key={index} className={layout.line}>
          <label className={s.field}>{t("Nama termin {0}", [index + 1])}
            <input value={item.name} required maxLength={200} onChange={e => updateTerm(index, { name: e.target.value })} />
          </label>
          <label className={s.field}>{t("Nilai (Rp)")}
            <input type="number" min={1} step={1} inputMode="numeric" required value={item.amountIdr || ""}
              onChange={e => updateTerm(index, { amountIdr: e.target.valueAsNumber || 0 })} />
          </label>
          <label className={s.field}>{t("Jatuh tempo")}
            <input type="date" value={item.dueOn} required onChange={e => updateTerm(index, { dueOn: e.target.value })} />
          </label>
          <label className={s.field}>{t("Ketentuan")}
            <select value={item.basis} onChange={e => updateTerm(index, { basis: e.target.value as Term["basis"] })}>
              <option value="advance">{t("Sebelum pelaksanaan")}</option>
              <option value="after_delivery">{t("Setelah pekerjaan diterima")}</option>
            </select>
          </label>
          <button type="button" className={s.button} aria-label={t("Hapus termin {0}", [index + 1])}
            disabled={fields.terms.length === 1} onClick={() => set("terms", fields.terms.filter((_, i) => i !== index))}>
            <Trash2 size={16} aria-hidden="true" />
          </button>
        </div>)}
        <p className={incorrectTotal ? s.attentionText : s.muted} role="status">
          {t("Jumlah termin {0} dari {1}", [consultantMoney(sum), consultantMoney(expected)])}
        </p>
      </section>}
      {invoice && <section className={s.panel}>
        <div className={s.heading}>
          <h2>{t("Rincian tagihan")}</h2>
          <button type="button" className={s.button} disabled={fields.items.length >= 12}
            onClick={() => set("items", [...fields.items, { description: "", quantity: 1, unitPriceIdr: Math.max(0, expected - sum) }])}>
            <Plus size={15} aria-hidden="true" />{t("Tambah baris")}
          </button>
        </div>
        {fields.items.map((item, index) => <div key={index} className={layout.line}>
          <label className={s.field}>{t("Uraian {0}", [index + 1])}
            <input required maxLength={400} value={item.description} onChange={e => updateItem(index, { description: e.target.value })} />
          </label>
          <label className={s.field}>{t("Jumlah")}
            <input type="number" required min={1} max={100000} step={1} value={item.quantity || ""}
              onChange={e => updateItem(index, { quantity: e.target.valueAsNumber || 0 })} />
          </label>
          <label className={s.field}>{t("Harga satuan (Rp)")}
            <input type="number" required min={1} step={1} value={item.unitPriceIdr || ""}
              onChange={e => updateItem(index, { unitPriceIdr: e.target.valueAsNumber || 0 })} />
          </label>
          <strong>{consultantMoney(item.quantity * item.unitPriceIdr)}</strong>
          <button type="button" className={s.button} aria-label={t("Hapus baris {0}", [index + 1])}
            disabled={fields.items.length === 1} onClick={() => set("items", fields.items.filter((_, i) => i !== index))}>
            <Trash2 size={16} aria-hidden="true" />
          </button>
        </div>)}
        <p className={incorrectTotal ? s.attentionText : s.muted} role="status">
          {t("Total tagihan {0} dari {1}", [consultantMoney(sum), consultantMoney(expected)])}
        </p>
      </section>}
      {kind !== "bap" && <section className={s.panel}>
        <h2>{t("Rekening pembayaran")}</h2>
        {skp ? <div className={layout.fields}>
          {textField("bankName", "Nama bank dan kantor cabang")}
          {textField("bankAccountNumber", "Nomor rekening", { max: 40, numeric: true })}
          {textField("bankAccountHolder", "Nama pemilik rekening")}
        </div> : fields.bankAccountNumber ? <p className={layout.invoiceAccount}>
          <span className={s.muted}>{t("Rekening dari SKP")}</span>
          <strong>{fields.bankAccountHolder}, {fields.bankName} no. {fields.bankAccountNumber}</strong>
        </p> : <p className={s.muted}>
          {t("Isi rekening BinaHub di SKP agar tercantum pada Invoice.")} <Link href={consultantDocumentPath(id, "skp", undefined, from)}>{t("Buka SKP")}</Link>
        </p>}
        <label className={s.field}>{t("Catatan pembayaran (opsional)")}
          <textarea rows={2} maxLength={1000} value={fields.paymentInstructions} onChange={e => set("paymentInstructions", e.target.value)}
            placeholder={t("Tambahkan catatan pembayaran jika diperlukan.")} />
        </label>
      </section>}
      <section className={s.panel}>
        <h2>{t(invoice ? "Catatan untuk klien" : "Isi dokumen")}</h2>
        <label className={s.field}>
          {t(invoice ? "Teks tambahan (opsional)" : "Edit teks draf")}
          <textarea value={fields.wording} rows={skp ? 15 : invoice ? 3 : 9} required={!invoice} maxLength={14000} onChange={e => set("wording", e.target.value)}
            aria-describedby={invoice ? undefined : "document-template-hint"} />
        </label>
        {!invoice && <p id="document-template-hint" className={s.muted}>{t(skp
          ? "Pertahankan [[NILAI]] dan [[TERMIN]] masing-masing sekali. PDF akan mengisinya dari nilai proposal dan termin. Gunakan ## untuk judul bagian dan - untuk poin."
          : "Pertahankan [[NILAI]] sekali agar nominal diambil dari termin SKP. Isi tanggal, kegiatan yang selesai, dan rincian serah terima.")}</p>}
      </section>
    </fieldset>
    <div className={layout.footer}>
      {error && <p className={s.error} role="alert">{t(error)}</p>}
      {message && <p className={s.success} role="status">{t(message)}</p>}
      <div className={s.actions}>
        {!locked && <button type="submit" className={s.primary} disabled={busy || incorrectTotal}>
          <Save size={16} aria-hidden="true" />{t("Simpan draf")}
        </button>}
        {!locked && <button type="button" className={s.button} disabled={busy || dirty || !saved || saved.stale} onClick={download}>
          <Download size={16} aria-hidden="true" />{t("Unduh PDF draf")}
        </button>}
        {saved && !saved.stale && !dirty && !busy && <Link
          href={workUrl(id, documentsDestination, from)} className={s.button}>
          {t("Lihat dokumen per termin")}<ArrowRight size={16} aria-hidden="true" />
        </Link>}
        {dirty && <button type="button" className={s.button} disabled={busy} onClick={() => setFields(initial)}>{t("Batalkan perubahan")}</button>}
        {error && !dirty && <button type="button" className={s.button} disabled={busy} onClick={reload}>{t("Muat ulang")}</button>}
      </div>
      {!locked && <p className={s.muted}>{dirty ? t("Simpan perubahan sebelum mengunduh atau memilih termin lain.")
        : saved ? t("Draf versi {0} · {1}", [saved.revision, consultantDate(saved.updatedAt, locale)]) : t("Belum disimpan")}</p>}
    </div>
  </form></>;
}
