"use client";

import { ArrowUpRight, Network } from "lucide-react";
import Link from "next/link";
import { consultantDate } from "@/lib/consultant-client";
import { useConsultantLocale } from "./consultant-language";
import { ConsultantPending } from "./consultant-data";
import s from "./consultant.module.css";

const stageLabels = {
  incoming: "Menunggu tinjauan", verified: "Referral terverifikasi", in_progress: "Sedang ditangani",
  won: "Deal berhasil", completed: "Serah terima selesai", closed: "Ditutup",
} as const;
const channelLabels = {
  recommendation: "Rekomendasi Program", team_diagnosis: "Diagnosis organisasi",
  individual_diagnosis: "Diagnosis individu", inquiry: "Inquiry", booking: "Konsultasi",
} as const;

export type ConsultantReferralOverview =
  | { connected: false }
  | { connected: true; page: number; total: number; totals: { visits: number; incoming: number; verified: number; inProgress: number; successful: number; review: number };
      records: { id: string; leadId?: string; name: string | null; stage: keyof typeof stageLabels; channels: (keyof typeof channelLabels)[]; updatedAt: string }[] };

export function ConsultantReferralPanel({ data, error, retry, onPage }: {
  data?: ConsultantReferralOverview;
  error?: string;
  retry: () => void;
  onPage: (page: number) => void;
}) {
  const { t, locale } = useConsultantLocale();
  if (data?.connected === false) return null;
  return <section className={s.panel} aria-labelledby="consultant-referral-title">
    <div className={s.panelTitle}><h2 id="consultant-referral-title"><Network size={19} aria-hidden="true" />{t("Referral saya")}</h2></div>
    {error ? <div role="alert" className={s.error}><p>{t("Referral belum dapat dimuat.")}</p><button type="button" className={s.button} onClick={retry}>{t("Coba lagi")}</button></div>
      : !data ? <ConsultantPending message="Memuat data referral…" />
      : <>
        <div className={s.stats}>
          <div className={s.stat}><strong>{data.totals.visits}</strong><span>{t("Kunjungan tautan")}</span></div>
          <div className={s.stat}><strong>{data.totals.incoming + data.totals.verified}</strong><span>{t("Referral baru")}</span></div>
          <div className={s.stat}><strong>{data.totals.inProgress}</strong><span>{t("Sedang ditangani")}</span></div>
          <div className={s.stat}><strong>{data.totals.successful}</strong><span>{t("Berhasil")}</span></div>
        </div>
        {data.records.length ? <ul className={s.agendaRows} aria-label={t("Daftar referral")}>
          {data.records.map(record => <li className={s.row} key={record.id}>
            <div>
              <span className={record.stage === "incoming" ? s.attentionBadge : s.badge}>{t(stageLabels[record.stage])}</span>
              <h3>{record.name ?? t("Referral")}</h3>
              <p className={s.muted}>{record.channels.map(channel => t(channelLabels[channel])).join(" · ")}</p>
            </div>
            <div className={s.actions}><time className={s.agendaDate} dateTime={record.updatedAt}>{consultantDate(record.updatedAt, locale)}</time>
              {record.leadId && <Link className={s.button} href={"/konsultan/clients/" + record.leadId}>{t("Buka peluang")} <ArrowUpRight size={16} aria-hidden="true" /></Link>}</div>
          </li>)}
        </ul> : <p className={s.compactEmpty}>{t(data.total ? "Belum ada referral pada halaman ini." : "Belum ada pengisian yang terhubung ke tautan referral Anda.")}</p>}
        {data.total > 5 || data.page > 0 ? <nav className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-4" aria-label={t("Halaman referral")}>
          <span className="text-sm text-slate-700">{t("Halaman {0}", [data.page + 1])}</span>
          <div className={s.actions}>
            <button type="button" className={s.button} disabled={!data.page} onClick={() => onPage(data.page - 1)}>{t("Sebelumnya")}</button>
            <button type="button" className={s.button} disabled={(data.page + 1) * 5 >= data.total || data.page >= 499} onClick={() => onPage(data.page + 1)}>{t("Berikutnya")}</button>
          </div>
        </nav> : null}
      </>}
  </section>;
}
