import { useId, useState } from "react";
import { RefreshCw } from "lucide-react";
import { EmailDailyTable, EmailMetricsFeedback, EmailMetricsTimestamp, EmailRateCharts, MetricsTable, emailMetricsEndpoint, emailRate, useEmailMetrics, type EmailCounts, type EmailMetricsAction } from "@/components/email-performance";

type Campaign = { id: string; name: string };

const number = new Intl.NumberFormat("id-ID");
const field = "min-h-11 rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-800";
const statusMetrics: { label: string; key: keyof EmailCounts; rate?: boolean }[] = [
  { label: "Diterima Resend", key: "accepted" },
  { label: "Sampai ke server penerima", key: "delivered", rate: true },
  { label: "Ditolak (bounce)", key: "bounced", rate: true },
  { label: "Ditandai spam", key: "complained", rate: true },
  { label: "Pernah tertunda", key: "delayed" },
  { label: "Gagal dikirim", key: "failed" },
  { label: "Dicegah Resend", key: "suppressed" },
  { label: "Diblokir sebelum kirim", key: "blocked" },
  { label: "Antrean / diproses", key: "pending" },
  { label: "Perlu diperiksa", key: "uncertain" },
];

export function OutboundEmailAnalytics({ campaignId, campaigns, onAction }: { campaignId: string; campaigns: Campaign[]; onAction: EmailMetricsAction }) {
  const title = useId();
  const [days, setDays] = useState("14");
  const [all, setAll] = useState(false);
  const [revision, setRevision] = useState(0);
  const params = new URLSearchParams({ days });
  if (!all) params.set("campaignId", campaignId);
  const current = useEmailMetrics(emailMetricsEndpoint + "?" + params, onAction, revision);
  const data = current?.data;

  const columns = ["Diterima Resend", "Sampai", "Dibuka", "Diklik"];
  const campaignNames = new Map(campaigns.map((campaign) => [campaign.id, campaign.name]));
  return <section aria-labelledby={title} className="mb-8 min-w-0 border-b border-slate-200 pb-6">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h3 id={title} className="text-lg font-semibold tracking-tight text-[#0B2C6B]">Analitik Outbound</h3>
        {data && <EmailMetricsTimestamp asOf={data.asOf} />}
      </div>
      <div className="flex flex-wrap gap-2">
        <select className={field} aria-label="Cakupan analitik" value={all ? "all" : "selected"} onChange={(event) => setAll(event.target.value === "all")}>
          <option value="selected">Kampanye ini</option><option value="all">Semua kampanye</option>
        </select>
        <select className={field} aria-label="Periode analitik" value={days} onChange={(event) => setDays(event.target.value)}>
          {["7", "14", "30", "90"].map((dayCount) => <option key={dayCount} value={dayCount}>{dayCount} hari terakhir</option>)}
        </select>
        <button type="button" className={`${field} inline-flex items-center gap-2 hover:bg-slate-50`} disabled={!current} onClick={() => setRevision((value) => value + 1)}>
          <RefreshCw size={14} aria-hidden="true" /> Perbarui analitik
        </button>
      </div>
    </div>
    <EmailMetricsFeedback current={current} />
    {data && <>
      <EmailRateCharts data={data} />
      {!data.campaigns.length && <p className="mt-4 rounded-lg bg-slate-50 p-4 text-sm text-slate-700">Belum ada pengiriman kampanye pada periode ini. Email uji internal tidak masuk analitik.</p>}
      <dl className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-slate-200 bg-slate-200 sm:grid-cols-3 xl:grid-cols-5">
        {statusMetrics.map(({ label, key, rate }) => <div key={key} className="min-w-0 bg-white p-3 sm:p-4">
          <dt className="text-xs font-medium text-slate-600">{label}</dt>
          <dd className="mt-1 flex flex-wrap items-baseline gap-x-2">
            <strong className="text-xl font-semibold tabular-nums text-[#0B2C6B]">{number.format(data.totals[key])}</strong>
            {rate && data.totals.accepted > 0 && <span className="text-xs tabular-nums text-slate-600">{emailRate(data.totals[key], data.totals.accepted)}</span>}
          </dd>
        </div>)}
      </dl>
      {all && data.campaigns.length > 0 && <MetricsTable title="Per kampanye" firstColumn="Kampanye" columns={[...columns, "Open Rate", "Click Rate"]} rows={data.campaigns
        .toSorted((a, b) => b.accepted - a.accepted)
        .map((row) => ({ key: row.campaignId, name: row.campaignName ?? campaignNames.get(row.campaignId) ?? "Kampanye arsip", cells: [
          row.accepted, row.delivered, row.opened, row.clicked, row.opened ? emailRate(row.opened, row.accepted) : "—", emailRate(row.clicked, row.accepted),
        ] }))} />}
      <EmailDailyTable data={data} />
    </>}
  </section>;
}
