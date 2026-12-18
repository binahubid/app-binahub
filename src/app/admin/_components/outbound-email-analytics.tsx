import { useEffect, useId, useState } from "react";
import { RefreshCw } from "lucide-react";

type Counts = {
  accepted: number; delivered: number; opened: number; clicked: number; resendClicked: number; websiteClicked: number;
  bounced: number; complained: number; delayed: number; failed: number; suppressed: number; blocked: number; pending: number; uncertain: number;
};
type Daily = Pick<Counts, "accepted" | "delivered" | "opened" | "clicked"> & { day: string };
type Snapshot = {
  totals: Counts;
  daily: Daily[];
  campaigns: (Counts & { campaignId: string })[];
  asOf: string;
};
type Action = (url: string, init?: RequestInit) => Promise<unknown>;
type Campaign = { id: string; name: string };

const number = new Intl.NumberFormat("id-ID");
const percent = new Intl.NumberFormat("id-ID", { style: "percent", minimumFractionDigits: 2, maximumFractionDigits: 2 });
const shortDate = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", timeZone: "UTC" });
const updatedAt = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });
const field = "min-h-11 rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-800";
const panel = "min-w-0 rounded-xl border border-slate-200 bg-white p-4 sm:p-5";
const ratio = (count: number, total: number) => total ? percent.format(count / total) : "—";
const scale = [100, 80, 60, 40, 20, 0];

function RateChart({ kind, daily, totals }: { kind: "opened" | "clicked"; daily: Daily[]; totals: Counts }) {
  const opened = kind === "opened";
  const title = opened ? "Open Rate" : "Click Rate";
  const available = totals.accepted > 0 && (!opened || totals.opened > 0);
  const spacing = Math.max(1, Math.ceil((daily.length - 1) / 4));

  return <article className={panel}>
    <h4 className="text-sm font-semibold text-slate-700">{title}</h4>
    <p className="mt-1 text-3xl font-semibold tracking-tight text-[#0B2C6B] tabular-nums">{available ? ratio(totals[kind], totals.accepted) : "—"}</p>
    <p className="mt-1 text-xs leading-5 text-slate-600">
      {opened && totals.accepted > 0 && !available ? "Belum ada sinyal buka dari Resend." : `${number.format(totals[kind])} dari ${number.format(totals.accepted)} email diterima Resend`}
    </p>
    <div className="mt-6" aria-hidden="true">
      <div className="grid grid-cols-[minmax(0,1fr)_2.8rem]">
        <div className="relative h-40 sm:h-52">
          <div className="absolute inset-0 flex flex-col justify-between">{scale.map((value) => <div key={value} className={value ? "border-t border-dashed border-slate-200" : "border-t border-slate-300"} />)}</div>
          <div className="absolute inset-0 flex items-end px-0.5">
            {daily.map((point) => <div className="flex h-full min-w-0 flex-1 items-end justify-center" key={point.day}>
              {available && point.accepted > 0 && point[kind] > 0 && <span
                className={`w-1/2 max-w-2 rounded-t-sm ${opened ? "bg-blue-500" : "bg-violet-500"}`}
                style={{ height: `${point[kind] / point.accepted * 100}%` }}
                title={`${shortDate.format(new Date(point.day))} · ${ratio(point[kind], point.accepted)} (${point[kind]}/${point.accepted})`}
              />}
            </div>)}
          </div>
        </div>
        <div className="flex h-40 flex-col justify-between pl-2 text-right text-[11px] leading-none text-slate-600 tabular-nums sm:h-52">
          {scale.map((value) => <span key={value}>{value}%</span>)}
        </div>
      </div>
      <div className="relative mt-2 mr-[2.8rem] h-4 whitespace-nowrap text-[11px] text-slate-600">
        {daily.map(({ day }, index) => {
          const last = index === daily.length - 1;
          if (index && !last && (index % spacing !== 0 || index >= daily.length - spacing / 2)) return null;
          const position = index === 0 ? 0 : last ? 100 : (index + 0.5) / daily.length * 100;
          return <span key={day} className={`absolute ${index === 0 ? "" : last ? "-translate-x-full" : "-translate-x-1/2"}`} style={{ left: `${position}%` }}>
            {shortDate.format(new Date(day))}
          </span>;
        })}
      </div>
    </div>
  </article>;
}

const statusMetrics: { label: string; key: keyof Counts; rate?: boolean }[] = [
  { label: "Diterima Resend", key: "accepted" },
  { label: "Sampai ke server penerima", key: "delivered", rate: true },
  { label: "Ditolak (bounce)", key: "bounced", rate: true },
  { label: "Ditandai spam", key: "complained", rate: true },
  { label: "Pernah tertunda", key: "delayed" },
  { label: "Gagal di Resend", key: "failed" },
  { label: "Dicegah Resend", key: "suppressed" },
  { label: "Diblokir sebelum kirim", key: "blocked" },
  { label: "Antrean / diproses", key: "pending" },
  { label: "Perlu diperiksa", key: "uncertain" },
];

export function OutboundEmailAnalytics({ campaignId, campaigns, onAction }: { campaignId: string; campaigns: Campaign[]; onAction: Action }) {
  const title = useId();
  const [days, setDays] = useState("14");
  const [all, setAll] = useState(false);
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<{ key: string; data?: Snapshot; error?: string }>();
  const params = new URLSearchParams({ days });
  if (!all) params.set("campaignId", campaignId);
  const url = `/api/admin/acquisition/email/analytics?${params}`;
  const key = `${revision}:${url}`;
  const current = result?.key === key ? result : undefined;
  const data = current?.data;

  useEffect(() => {
    const controller = new AbortController();
    const timeout = setTimeout(() => {
      controller.abort();
      setResult({ key, error: "Analitik terlalu lama dimuat. Coba perbarui lagi." });
    }, 25000);
    void onAction(url, { signal: controller.signal, cache: "no-store" }).then((value) => {
      if (controller.signal.aborted) return;
      const snapshot = value as Snapshot;
      if (!snapshot?.totals || !Array.isArray(snapshot.daily) || !snapshot.daily.length || !Array.isArray(snapshot.campaigns) || !Number.isFinite(Date.parse(snapshot.asOf))) {
        throw new Error("Data analitik belum tersedia.");
      }
      setResult({ key, data: snapshot });
    }).catch(() => {
      if (!controller.signal.aborted) setResult({ key, error: "Analitik belum dapat dimuat. Coba perbarui lagi." });
    }).finally(() => clearTimeout(timeout));
    return () => { clearTimeout(timeout); controller.abort(); };
  }, [key, onAction, url]);

  const columns = ["Diterima Resend", "Sampai", "Dibuka", "Diklik"];
  const campaignNames = new Map(campaigns.map((campaign) => [campaign.id, campaign.name]));
  return <section aria-labelledby={title} className="mb-8 min-w-0 border-b border-slate-200 pb-6">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h3 id={title} className="text-lg font-semibold tracking-tight text-[#0B2C6B]">Analitik Outbound</h3>
        {data && <p className="mt-1 text-xs text-slate-600">Data dimuat {updatedAt.format(new Date(data.asOf))} WIB</p>}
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
    {!current && <p role="status" className="mt-4 rounded-lg bg-slate-50 p-4 text-sm text-slate-600">Memuat analitik email…</p>}
    {current?.error && <p role="alert" className="mt-4 rounded-lg bg-amber-50 p-4 text-sm text-amber-900">{current.error}</p>}
    {data && <>
      <div className="mt-5 grid min-w-0 gap-4 lg:grid-cols-2">
        <RateChart kind="opened" daily={data.daily} totals={data.totals} />
        <RateChart kind="clicked" daily={data.daily} totals={data.totals} />
      </div>
      <p className="mt-3 text-xs leading-5 text-slate-600">
        Persentase memakai jumlah email yang diterima Resend pada tanggal kirim (WIB). Setiap email dihitung sekali per metrik. Angka buka dipengaruhi pengaturan privasi email.
      </p>
      <p className="mt-1 text-xs leading-5 text-slate-600">
        Resend mencatat klik pada {number.format(data.totals.resendClicked)} email ({ratio(data.totals.resendClicked, data.totals.accepted)}). Tautan BinaHub mencatat klik pada {number.format(data.totals.websiteClicked)} email ({ratio(data.totals.websiteClicked, data.totals.accepted)}). Click Rate menggabungkan keduanya dan menghitung tiap email sekali.
      </p>
      {!data.campaigns.length && <p className="mt-4 rounded-lg bg-slate-50 p-4 text-sm text-slate-700">Belum ada pengiriman kampanye pada periode ini. Email uji internal tidak masuk analitik.</p>}
      <dl className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-slate-200 bg-slate-200 sm:grid-cols-3 xl:grid-cols-5">
        {statusMetrics.map(({ label, key, rate }) => <div key={key} className="min-w-0 bg-white p-3 sm:p-4">
          <dt className="text-xs font-medium text-slate-600">{label}</dt>
          <dd className="mt-1 flex flex-wrap items-baseline gap-x-2">
            <strong className="text-xl font-semibold tabular-nums text-[#0B2C6B]">{number.format(data.totals[key])}</strong>
            {rate && data.totals.accepted > 0 && <span className="text-xs tabular-nums text-slate-600">{ratio(data.totals[key], data.totals.accepted)}</span>}
          </dd>
        </div>)}
      </dl>
      {all && data.campaigns.length > 0 && <MetricsTable title="Per kampanye" firstColumn="Kampanye" columns={[...columns, "Open Rate", "Click Rate"]} rows={data.campaigns
        .toSorted((a, b) => b.accepted - a.accepted)
        .map((row) => ({ key: row.campaignId, name: campaignNames.get(row.campaignId) ?? "Kampanye arsip", cells: [
          row.accepted, row.delivered, row.opened, row.clicked, row.opened ? ratio(row.opened, row.accepted) : "—", ratio(row.clicked, row.accepted),
        ] }))} />}
      <details className="mt-5 rounded-xl border border-slate-200 px-4">
        <summary className="cursor-pointer py-3 text-sm font-semibold text-[#0B2C6B]">Rincian harian</summary>
        <MetricsTable title="Rincian harian" firstColumn="Tanggal (WIB)" columns={[...columns, "Open Rate", "Click Rate"]} rows={data.daily.map((row) => ({
          key: row.day, name: shortDate.format(new Date(row.day)),
          cells: [row.accepted, row.delivered, row.opened, row.clicked, data.totals.opened ? ratio(row.opened, row.accepted) : "—", ratio(row.clicked, row.accepted)],
        }))} />
      </details>
    </>}
  </section>;
}

function MetricsTable({ title, firstColumn, columns, rows }: {
  title: string; firstColumn: string; columns: string[]; rows: { key: string; name: string; cells: (number | string)[] }[];
}) {
  return <div tabIndex={0} role="region" aria-label={title} className="mt-4 overflow-x-auto rounded-lg border border-slate-200">
    <table className="w-full text-left text-xs tabular-nums">
      <caption className="sr-only">{title}</caption>
      <thead className="bg-slate-50 text-slate-700"><tr>
        <th scope="col" className="px-3 py-3">{firstColumn}</th>
        {columns.map((label) => <th key={label} scope="col" className="whitespace-nowrap px-3 py-3 text-right">{label}</th>)}
      </tr></thead>
      <tbody>{rows.map((row) => <tr key={row.key} className="border-t border-slate-100">
        <th scope="row" className="whitespace-nowrap px-3 py-2.5 font-medium text-slate-900">{row.name}</th>
        {row.cells.map((cell, index) => <td key={columns[index]} className="px-3 py-2.5 text-right text-slate-700">{typeof cell === "number" ? number.format(cell) : cell}</td>)}
      </tr>)}</tbody>
    </table>
  </div>;
}
