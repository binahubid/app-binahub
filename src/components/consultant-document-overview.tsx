"use client";

import Link from "next/link";
import { ArrowRight, ClipboardCheck, FileSignature, ReceiptText } from "lucide-react";
import { consultantDocumentIssueLabel, consultantMoney, type ConsultantDocumentProgress, type ConsultantDocumentStatus } from "@/lib/consultant-client";
import { consultantDocumentPath, type ConsultantDocumentKind, type WorkDestination } from "@/lib/consultant-workflow";
import { ConsultantPending, useConsultantData } from "./consultant-data";
import { useConsultantLocale } from "./consultant-language";
import s from "./consultant.module.css";
import layout from "./consultant-document-workspace.module.css";

const blocked = {
  assignment: { text: "Dokumen dikelola oleh konsultan yang ditugaskan pada peluang ini." },
  closed: { text: "Peluang sudah ditutup." },
  proposal: {
    text: "Kirim Proposal Pelaksanaan sebelum menyiapkan SKP.",
    label: "Buka proposal", destination: { section: "proposal" },
  },
  agreement: {
    text: "Setelah klien setuju, simpan jadwal dan rincian di tab Kesepakatan.",
    label: "Buka Kesepakatan", destination: { section: "preparation", target: "preparation" },
  },
} as const;

const documentInfo = {
  skp: { label: "SKP", description: "Surat Konfirmasi Pekerjaan dan jadwal pembayaran.", icon: FileSignature },
  bap: { label: "BAP", description: "Catat pekerjaan yang sudah diterima klien.", icon: ClipboardCheck },
  invoice: { label: "Invoice", description: "Tagihan sesuai nilai termin di SKP.", icon: ReceiptText },
} as const;

function DocumentRow({ id, from, kind, term, saved, primary }: {
  id: string; from: string; kind: ConsultantDocumentKind; term?: number;
  saved: ConsultantDocumentStatus | null; primary?: boolean;
}) {
  const { t } = useConsultantLocale();
  const { label, description, icon: Icon } = documentInfo[kind];
  const status = saved?.stale ? "Perlu ditinjau" : saved?.issue ? consultantDocumentIssueLabel(saved.issue, kind !== "invoice")
    : saved ? "Draf tersimpan" : "Belum dibuat";
  const action = saved?.stale ? "Tinjau draf {0}" : saved?.issue ? "Buka {0}" : saved ? "Buka draf {0}" : "Buat draf {0}";
  return <div className={layout.documentRow}>
    <Icon size={20} aria-hidden="true" className={layout.documentIcon} />
    <div className={layout.documentName}>
      <strong>{t(label)}</strong>
      <p className={s.muted}>{t(description)}</p>
    </div>
    <span className={layout.documentStatus} data-tone={saved?.stale ? "review" : saved ? "saved" : undefined}>
      {t(status)}
    </span>
    <Link href={consultantDocumentPath(id, kind, term, from)} className={primary ? s.primary : s.button}>
      {t(action, [t(label)])}<ArrowRight size={16} aria-hidden="true" />
    </Link>
  </div>;
}

export function ConsultantDocumentOverview({ id, from, state, canHandoff, onMove }: {
  id: string; from: string; state: "ready" | keyof typeof blocked; canHandoff: boolean;
  onMove: (destination: WorkDestination) => void;
}) {
  const { t, locale } = useConsultantLocale();
  const summary = useConsultantData<ConsultantDocumentProgress>(
    state === "ready" ? `/api/konsultan/${encodeURIComponent(id)}/documents?view=overview` : null,
  );
  const data = summary.data;
  const blocker = state === "ready" ? null : blocked[state];
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" });
  return <section className={layout.documentOverview} id="work-documents" tabIndex={-1} aria-labelledby="work-documents-title">
    <header className={layout.overviewHeading}>
      <div>
        <h2 id="work-documents-title">{t("Dokumen pelaksanaan")}</h2>
        <p className={s.muted}>{t("Mulai dari SKP, lalu siapkan dokumen untuk tiap termin pembayaran.")}</p>
      </div>
      {data && <div className={layout.overviewTotal}>
        <span className={s.muted}>{t("Nilai kesepakatan")}</span>
        <strong>{consultantMoney(data.total)}</strong>
      </div>}
    </header>
    {blocker ? <div className={layout.documentNotice}>
      <p>{t(blocker.text)}</p>
      {"destination" in blocker && <button type="button" className={s.primary} onClick={() => onMove(blocker.destination)}>
        {t(blocker.label)}<ArrowRight size={16} aria-hidden="true" />
      </button>}
    </div> : summary.error ? <div className={layout.documentNotice}>
      <p className={s.error} role="alert">{t(summary.error)}</p>
      <button type="button" className={s.button} onClick={summary.reload}>{t("Coba lagi")}</button>
    </div> : !data ? <ConsultantPending message="Memuat dokumen…" /> : <>
      <div className={layout.skpStage} data-start={!data.skp || undefined}>
        <DocumentRow id={id} from={from} kind="skp" saved={data.skp} primary={!data.skp} />
      </div>
      <section className={layout.termSection} aria-labelledby="documents-terms">
        <h3 id="documents-terms">{t("Dokumen per termin")}</h3>
        {!data.skp ? <p className={s.muted}>{t("Simpan SKP untuk membuka Invoice dan BAP sesuai termin.")}</p> : <>
          <p className={s.muted}>{t("Tandatangani SKP bersama klien sebelum mengirim tagihan.")}</p>
          <ol className={layout.termList}>
            {data.terms.map(term => <li key={term.index} className={layout.termGroup}>
              <header className={layout.termHeading}>
                <div>
                  <h4>{term.name}</h4>
                  <p className={s.muted}>{t(term.basis === "advance" ? "Sebelum pelaksanaan" : "Setelah pekerjaan diterima")}</p>
                </div>
                <div className={layout.termValue}>
                  <strong>{consultantMoney(term.amountIdr)}</strong>
                  <span className={s.muted}>{t("Jatuh tempo {0}", [date.format(new Date(term.dueOn + "T00:00:00Z"))])}</span>
                </div>
              </header>
              {term.basis === "after_delivery" && <DocumentRow id={id} from={from} kind="bap" term={term.index} saved={term.bap} />}
              <DocumentRow id={id} from={from} kind="invoice" term={term.index} saved={term.invoice} />
              {term.basis === "after_delivery" && <p className={layout.termNote}>{t("Kirim Invoice setelah BAP ditandatangani.")}</p>}
            </li>)}
          </ol>
        </>}
      </section>
      {data.skp && canHandoff && <footer className={layout.overviewFooter}>
        <button type="button" className={s.button} onClick={() => onMove({ section: "handoff", target: "handoff" })}>
          {t("Buka serah terima")}<ArrowRight size={16} aria-hidden="true" />
        </button>
      </footer>}
    </>}
  </section>;
}
