"use client";

import { ArrowUpRight, Copy, Link2, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { consultantDate, consultantRequest } from "@/lib/consultant-client";
import { useConsultantLocale } from "./consultant-language";
import { ConsultantPending, useConsultantData } from "./consultant-data";
import s from "./consultant.module.css";

const stageLabels = {
  incoming: "Menunggu tinjauan", verified: "Referral terverifikasi", in_progress: "Sedang ditangani",
  won: "Deal berhasil", completed: "Serah terima selesai", closed: "Ditutup",
} as const;
const channelLabels = {
  recommendation: "Rekomendasi Program", team_diagnosis: "Diagnosis organisasi",
  individual_diagnosis: "Diagnosis individu", inquiry: "Inquiry", booking: "Konsultasi",
} as const;

type ReferralShare = { code: string; enabled: boolean };
const endpoint = "/api/konsultan/referrals";

export type ConsultantReferralOverview =
  | { connected: false }
  | { connected: true; share?: ReferralShare | null; page: number; total: number; totals: { visits: number; incoming: number; verified: number; inProgress: number; successful: number; review: number };
      records: { id: string; leadId?: string; name: string | null; stage: keyof typeof stageLabels; channels: (keyof typeof channelLabels)[]; updatedAt: string }[] };

export function ConsultantReferralPanel({ data, error, retry, onPage }: {
  data?: ConsultantReferralOverview;
  error?: string;
  retry: () => void;
  onPage: (page: number) => void;
}) {
  const { t, locale } = useConsultantLocale();
  if (data?.connected === false) return <p className={s.compactEmpty}>{t("Akun konsultan Anda perlu terhubung dengan AMS untuk mengakses referral.")}</p>;
  return <section className={s.panel} aria-labelledby="consultant-referral-title">
    <div className={s.panelTitle}><h2 id="consultant-referral-title">{t("Riwayat referral")}</h2></div>
    {error ? <div role="alert" className={s.error}><p>{t("Referral belum dapat dimuat.")}</p><button type="button" className={s.button} onClick={retry}>{t("Coba lagi")}</button></div>
      : !data ? <ConsultantPending message="Memuat data referral…" />
      : <>
        <div className={s.homeTeamStats}>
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

export function ConsultantReferrals() {
  const { t } = useConsultantLocale();
  const [page, setPage] = useState(0);
  const [paused, setPaused] = useState(false);
  const [setupBusy, setSetupBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);
  const { data, error, reload } = useConsultantData<ConsultantReferralOverview>(endpoint + "?share=1&page=" + page);
  const shared = data?.connected ? data.share : undefined;
  const link = shared?.enabled ? "https://binahub.id/?ref=" + shared.code : null;

  async function setup() {
    setSetupBusy(true);
    setMessage("");
    setFailed(false);
    try {
      const result = await consultantRequest<{ connected: boolean; share?: ReferralShare }>(endpoint, { action: "setup" });
      setPaused(result.share?.enabled === false);
      setFailed(!result.connected);
      if (!result.connected) setMessage("Buka AMS untuk memeriksa status akun konsultan Anda.");
      reload();
    } catch {
      setFailed(true);
      setMessage("Tautan referral belum dapat disiapkan. Coba lagi.");
    } finally {
      setSetupBusy(false);
    }
  }

  async function copyLink() {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      setFailed(false);
      setMessage("Tautan berhasil disalin.");
    } catch {
      setFailed(true);
      setMessage("Salin tautan dari kolom di atas.");
    }
  }

  return <div className={s.homeDashboard}>
    <header className={s.heading}>
      <div><h1>{t("Referral saya")}</h1><p>{t("Bagikan tautan Anda, lihat asal referral, dan lanjutkan peluang dari sini.")}</p></div>
      <button type="button" className={s.button} onClick={() => { setPaused(false); setMessage(""); reload(); }}>
        <RefreshCw size={16} aria-hidden="true" />{t("Perbarui")}
      </button>
    </header>
    {data?.connected && <section className={s.referralShare} aria-labelledby="referral-share-title">
      <div className={s.homeReferralIcon}><Link2 size={20} aria-hidden="true" /></div>
      <div className={s.referralShareContent}>
        <h2 id="referral-share-title">{t("Tautan referral Anda")}</h2>
        {link ? <div className={s.referralShareActions}>
          <input type="url" value={link} readOnly aria-label={t("Tautan referral Anda")}
            onFocus={event => event.currentTarget.select()} />
          <button type="button" className={s.primary} onClick={copyLink}><Copy size={16} aria-hidden="true" />{t("Salin tautan")}</button>
        </div> : <>
          <p className={s.muted}>{t(paused ? "Tautan referral Anda sedang dijeda. Hubungi admin untuk mengaktifkannya kembali."
            : "Siapkan tautan pribadi untuk mengundang calon klien ke BinaHub.")}</p>
          {!paused && <button type="button" className={s.button} onClick={setup} disabled={setupBusy}>
            {t(setupBusy ? "Menyiapkan tautan…" : "Siapkan tautan")}
          </button>}
        </>}
        {message && <p className={failed ? s.error : s.muted} role={failed ? "alert" : "status"}>{t(message)}</p>}
      </div>
    </section>}
    <ConsultantReferralPanel data={data} error={error} retry={reload} onPage={setPage} />
  </div>;
}
