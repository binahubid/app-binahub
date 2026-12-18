"use client";

import { useEffect, useState, type FormEvent } from "react";
import { BarChart3, Download } from "lucide-react";
import { consultantRequest, stageLabels } from "@/lib/consultant-client";
import { parseCsvRows } from "@/app/admin/_lib/prospect-import";
import { ConsultantGrowthNav } from "./consultant-growth-nav";
import { ConsultantPending, PendingSkeleton } from "./consultant-data";
import { EmailDailyTable, EmailDeliveryMetrics, EmailMetricsFeedback, EmailMetricsTimestamp, EmailRateCharts, emailMetricsEndpoint, emailRate, useEmailMetrics, type EmailMetricsSnapshot } from "./email-performance";
import { OutboundDiagnosisProgress } from "./outbound-diagnosis-progress";

type Data = {
  sales: { leads: number; won: number; lost: number; dealValue: number | null; pricedDeals: number; open: number; overdue: number };
  clients: Record<string,number>;
  byCatalog?: { code: string; name: string; deals: number; value: number }[];
  bySource: { source: string; leads: number; won: number; lost: number; value: number | null }[];
  pipeline: Record<string,number>;
  trend: { day: string; leads: number; won: number }[];
  email: { sender: string; step: number; campaign: string; sent: number; delivered: number; clicked: number; bounced: number; complained: number; failed: number; pending: number }[];
  referrals: { new: number; verified: number; review: number; assigned: number; won: number };
  referralChannels: { channel: string; total: number; cases: number }[];
  ads: { platform: string; campaign: string; spend: number | null; impressions: number | null; clicks: number | null; leads: number; won: number }[];
};
type Response = { current: Data; previous: Data | null; from: string; to: string };
type Cell = string | number | null;
type Row = Cell[];
type View = "Ringkasan" | "Penjualan" | "Katalog" | "Klien" | "Email Blast" | "Email" | "Kampanye Ads" | "Referral";

const endpoint = "/api/konsultan/analytics";
const sourceLabels: Record<string, string> = {
  spin_discovery: "Rekomendasi Program", insight_assessment: "Diagnosis organisasi", individual_assessment: "Diagnosis individu",
  contact_form: "Inquiry", "cal.com": "Konsultasi", referral: "Referral", outbound: "Outbound BinaHub",
  manual_upload: "Impor manual", ai_lead_discovery: "AI lead discovery", unknown: "Belum diketahui",
  recommendation: "Rekomendasi Program", team_diagnosis: "Diagnosis organisasi", individual_diagnosis: "Diagnosis individu",
  inquiry: "Inquiry", booking: "Konsultasi",
};
const platforms: Record<string,string> = { google: "Google Ads", meta: "Meta Ads", linkedin: "LinkedIn Ads", tiktok: "TikTok Ads", other: "Platform lain" };
const clients: Record<string,string> = { new: "Akun baru", onboarding: "Onboarding", active: "Aktif", atRisk: "Perlu perhatian", inactive: "Tidak aktif", churned: "Berhenti" };
const id = new Intl.NumberFormat("id-ID");
const rupiah = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });
const number = (n: number | null) => n === null ? "—" : id.format(n);
const money = (n: number | null) => n === null ? "—" : rupiah.format(n);
const ratio = (top: number, bottom: number) => bottom ? id.format(Math.round(top / bottom * 1000) / 10) + "%" : "—";
const button = "inline-flex min-h-11 items-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-[#0b2c6b] hover:bg-blue-50 enabled:cursor-pointer";
const field = "min-h-11 rounded-md border border-slate-300 bg-white px-3 text-sm";
const panel = "rounded-lg border border-slate-200 bg-white p-4 sm:p-6";

function Metric({ title, value, note, delta }: { title: string; value: string; note: string; delta?: number }) {
  return <article className={panel}>
    <p className="text-sm font-semibold text-slate-600">{title}</p>
    <p className="mt-2 text-2xl font-bold leading-tight tracking-tight tabular-nums text-[#0b2c6b] sm:text-3xl">{value}</p>
    <p className="mt-2 text-xs leading-5 text-slate-600">{note}</p>
    {delta !== undefined && <p className="mt-1 text-xs font-semibold text-slate-700">{delta > 0 ? "+" : ""}{number(delta)} vs periode sebelumnya</p>}
  </article>;
}

function Table({ columns, rows, empty = "Belum ada data pada filter ini." }: { columns: string[]; rows: Row[]; empty?: string }) {
  if (!rows.length) return <p className="p-4 text-sm text-slate-600">{empty}</p>;
  return <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={columns.join(", ")}>
    <table className="w-full border-collapse text-left text-sm tabular-nums">
      <thead className="border-b border-slate-200 bg-slate-50"><tr>{columns.map(column =>
        <th key={column} scope="col" className="px-3 py-3 text-xs font-semibold text-slate-700">{column}</th>)}</tr></thead>
      <tbody>{rows.map((row, i) => <tr className="border-b border-slate-100 last:border-0" key={i}>
        {row.map((value, j) => j === 0 ? <th key={j} className="px-3 py-3 font-semibold text-slate-900" scope="row">{value}</th>
          : <td key={j} className="whitespace-nowrap px-3 py-3 text-slate-700">{typeof value === "number" || value === null ? number(value) : value}</td>)}
      </tr>)}</tbody>
    </table>
  </div>;
}

function download(columns: string[], rows: Row[]) {
  const cell = (value: Cell) => {
    const safe = value === null ? "" : String(value);
    return '"' + (/^[=+@\-\s]/.test(safe) && typeof value === "string" ? "'" + safe : safe).replaceAll('"', '""') + '"';
  };
  const file = URL.createObjectURL(new Blob(["\uFEFF" + [columns,...rows].map(row => row.map(cell).join(",")).join("\n")], { type: "text/csv;charset=utf-8" }));
  const anchor = document.createElement("a");
  anchor.href = file; anchor.download = "analitik-binahub.csv"; anchor.click();
  setTimeout(() => URL.revokeObjectURL(file), 1000);
}

async function requestEmailMetrics(url: string, init?: RequestInit) {
  const snapshot = await consultantRequest<EmailMetricsSnapshot>(url, undefined, "GET", init?.signal ?? undefined);
  if (!Array.isArray(snapshot?.campaigns) || snapshot.campaigns.some((row) =>
    typeof row.campaignName !== "string" || typeof row.deliveryIssues !== "number"
  )) throw new Error("Rincian kampanye email belum tersedia.");
  return snapshot;
}

function AdminEmailAnalytics({ days, blast, campaignId, onCampaignChange, step, revision }: {
  days: string; blast: boolean; campaignId: string; onCampaignChange: (id: string) => void; step: string; revision: number;
}) {
  const query = new URLSearchParams({ days, sender: blast ? "binahub" : "consultant" });
  if (blast) {
    query.set("listCampaigns", "1");
    if (campaignId) query.set("campaignId", campaignId);
  } else if (step) query.set("step", step);
  const current = useEmailMetrics(emailMetricsEndpoint + "?" + query, requestEmailMetrics, revision);
  const data = current?.data;
  const columns = ["Kampanye", ...(blast ? [] : ["Langkah"]), "Diterima Resend", "Terkirim", "Rasio terkirim",
    "Dibuka", "Open Rate", "Diklik", "Click Rate", "Ditolak", "Spam", "Gagal / perlu cek", "Menunggu"];
  const rows = data?.campaigns.toSorted((a, b) =>
    a.campaignName.localeCompare(b.campaignName, "id") || a.sender.localeCompare(b.sender) || a.step - b.step
  ).map((row) => [
    row.campaignName, ...(blast ? [] : [row.step ? "Follow-up " + row.step : "Email pertama"]),
    row.accepted, row.delivered, emailRate(row.delivered, row.accepted),
    row.opened, row.opened ? emailRate(row.opened, row.accepted) : "—", row.clicked, emailRate(row.clicked, row.accepted),
    row.bounced, row.complained, row.deliveryIssues, row.pending,
  ]) ?? [];

  return <section aria-label={blast ? "Kinerja Email Blast" : "Kinerja Email Konsultan"}>
    <div className="flex flex-wrap items-end justify-between gap-3">
      {blast && <label className="grid gap-1 text-xs font-semibold text-slate-700">Kampanye Email Blast
        <select className={field} value={campaignId} onChange={event => onCampaignChange(event.target.value)}>
          <option value="">Semua kampanye</option>
          {campaignId && !data?.availableCampaigns?.some(item => item.id === campaignId) && <option value={campaignId}>Kampanye terpilih</option>}
          {data?.availableCampaigns?.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </label>}
      {data && <EmailMetricsTimestamp asOf={data.asOf} />}
    </div>
    <EmailMetricsFeedback current={current} />
    {data && <>
      <EmailRateCharts data={data} />
      {blast && <EmailDeliveryMetrics totals={data.totals} />}
      <section className="mt-5 overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 p-4">
          <h2 className="font-bold text-slate-950">{blast ? "Hasil per kampanye Email Blast" : "Hasil per kampanye dan langkah"}</h2>
          <button type="button" className={button} disabled={!rows.length} onClick={() => download(columns, rows)}><Download size={16} /> Unduh CSV</button>
        </div>
        <Table columns={columns} rows={rows} empty="Belum ada pengiriman yang sesuai dengan filter." />
      </section>
      <EmailDailyTable data={data} />
    </>}
    {blast && <OutboundDiagnosisProgress key={days + ":" + campaignId} days={days} campaignId={campaignId} revision={revision} />}
  </section>;
}

export function SalesAnalytics({ admin = false, initialView = "Ringkasan", initialCampaignId = "" }: {
  admin?: boolean; initialView?: View; initialCampaignId?: string;
}) {
  const [view, setView] = useState<View>(initialView);
  const [days, setDays] = useState("30");
  const [source, setSource] = useState("");
  const [compare, setCompare] = useState(false);
  const [campaignId, setCampaignId] = useState(initialCampaignId);
  const [step, setStep] = useState("");
  const [platform, setPlatform] = useState("");
  const [data, setData] = useState<Response | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [reload, setReload] = useState(0);
  const [uploading, setUploading] = useState(false);
  const blast = admin && view === "Email Blast";
  const adminEmail = admin && (view === "Email" || blast);
  const views: View[] = ["Ringkasan", "Penjualan", "Katalog", "Klien", ...(admin ? ["Email Blast" as const] : []), "Email", ...(admin ? ["Kampanye Ads" as const] : []), "Referral"];
  const filter = new URLSearchParams({ scope: admin ? "admin" : "mine", days, source, compare: compare ? "1" : "0" }).toString();

  useEffect(() => {
    if (adminEmail) return;
    const controller = new AbortController();
    void consultantRequest<Response>(endpoint + "?" + filter, undefined, "GET", controller.signal)
      .then(value => { if (!controller.signal.aborted) { setError(""); setData(value); } })
      .catch(error => { if (!controller.signal.aborted) setError(error.message); });
    return () => controller.abort();
  }, [adminEmail, filter, reload]);

  function change(apply: () => void) {
    setData(null); setError(""); apply();
  }

  async function importAds(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const file = new FormData(form).get("csv");
    if (!(file instanceof File)) return;
    setError(""); setMessage(""); setUploading(true);
    try {
      if (file.size > 30000) throw new Error("Gunakan CSV maksimal 30 KB.");
      const [head,...rows] = parseCsvRows((await file.text()).replace(/^\uFEFF/, ""));
      if (!head || head.join(",").toLowerCase() !== "tanggal,platform,kampanye,impresi,klik,biaya_idr"
        || rows.length < 1 || rows.length > 150 || rows.some(row => row.length !== 6 || row.some(value => !value)))
        throw new Error("CSV harus mengikuti kolom template, dengan 1–150 baris lengkap.");
      const records = rows.map(([day, platform, campaign, impressions, clicks, spend]) => ({
        day,platform:platform.toLowerCase(),campaign,impressions:Number(impressions),clicks:Number(clicks),spend_idr:Number(spend),
      }));
      await consultantRequest(endpoint, { records });
      setMessage(records.length + " baris laporan Ads disimpan."); form.reset();
      setReload(value => value + 1);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Impor belum tersimpan.");
    } finally { setUploading(false); }
  }

  let columns: string[] = [];
  let rows: Row[] = [];
  let tableTitle = "";
  const current = data?.current;
  const previous = data?.previous;
  const sales = current?.sales;
  const closeRate = sales ? ratio(sales.won,sales.won + sales.lost) : "—";
  const mail = (current?.email ?? []).filter(row => !step || String(row.step) === step);
  const ads = (current?.ads ?? []).filter(row => !platform || row.platform === platform);
  if (current) {
    if (view === "Ringkasan") {
      tableTitle = "Prospek dan deal per hari"; columns = ["Tanggal (WIB)", "Prospek baru", "Deal menang"];
      rows = [...current.trend].reverse().map(row => [row.day,row.leads,row.won]);
    } else if (view === "Penjualan") {
      tableTitle = "Asal peluang"; columns = ["Sumber","Prospek baru","Menang","Tidak dilanjutkan","Tingkat keberhasilan","Nilai deal"];
      rows = current.bySource.map(row => [sourceLabels[row.source] || row.source,row.leads,row.won,row.lost,ratio(row.won,row.won+row.lost),money(row.value)]);
    } else if (view === "Katalog") {
      tableTitle = "Penjualan per kode katalog";
      columns = ["Kode katalog", "Program", "Deal yang memuat program", "Nilai program (Rp)"];
      rows = (current.byCatalog ?? []).map(row => [row.code, row.name, row.deals, row.value]);
    } else if (view === "Klien") {
      tableTitle = "Status akun klien"; columns = ["Status","Akun"];
      rows = Object.entries(clients).map(([key,label]) => [label,current.clients[key] ?? 0]);
    } else if (view === "Email") {
      tableTitle = "Hasil per kampanye dan langkah"; columns = ["Kampanye","Pengirim","Langkah","Diterima Resend","Terkirim","Klik","Ditolak","Spam","Gagal / perlu cek","Menunggu","Rasio terkirim"];
      rows = mail.map(row => [row.campaign,row.sender === "consultant" ? "Konsultan" : "BinaHub",
        row.step ? "Follow-up " + row.step : "Email pertama",row.sent,row.delivered,row.clicked,row.bounced,row.complained,row.failed,row.pending,ratio(row.delivered,row.sent)]);
    } else if (view === "Referral") {
      tableTitle = "Jalur masuk referral"; columns = ["Jalur","Pengisian","Prospek unik per jalur"];
      rows = current.referralChannels.map(row => [sourceLabels[row.channel] || row.channel,row.total,row.cases]);
    } else {
      tableTitle = "Kinerja kampanye Ads"; columns = ["Kampanye (UTM)","Platform","Impresi","Klik","Biaya","Prospek","Deal menang","Biaya per prospek"];
      rows = ads.map(row => [row.campaign,platforms[row.platform],row.impressions,row.clicks,money(row.spend),row.leads,row.won,
        money(row.spend !== null && row.leads ? row.spend / row.leads : null)]);
    }
  }
  const pipelineStages = Object.entries(stageLabels).filter(([key]) => !["won","lost"].includes(key));
  const biggest = Math.max(1, ...pipelineStages.map(([key]) => current?.pipeline[key] ?? 0));

  return <div className="mx-auto max-w-7xl space-y-5">
    {!admin && <ConsultantGrowthNav />}
    <header className="flex flex-wrap items-end justify-between gap-3"><div>
      {!admin && <h1 className="text-3xl font-bold tracking-tight text-slate-950">Analitik saya</h1>}
      <p className="max-w-2xl text-sm leading-6 text-slate-600">{admin ? "Tinjau penjualan, perkembangan klien, dan hasil kampanye BinaHub."
        : "Tinjau peluang yang Anda tangani, kinerja email, dan referral yang masuk."}</p></div>
      <button type="button" className={button} onClick={() => change(() => setReload(value => value + 1))}>Perbarui</button>
    </header>
    <div className="flex flex-wrap gap-2" role="group" aria-label="Bagian analitik">
      {views.map(item => <button type="button" aria-pressed={view === item} className={button + (view === item ? " !border-[#0b2c6b] !bg-[#0b2c6b] !text-white" : "")}
        key={item} onClick={() => setView(item)}>{item}</button>)}
    </div>
    <div className="flex flex-wrap items-end gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
      <label className="grid gap-1 text-xs font-semibold text-slate-700">Periode (WIB)<select className={field} value={days}
        onChange={event => change(() => setDays(event.target.value))}>{["7","30","90"].map(number =>
          <option key={number} value={number}>{number} hari terakhir</option>)}</select></label>
      {adminEmail && !blast && <label className="grid gap-1 text-xs font-semibold text-slate-700">Langkah<select className={field} value={step} onChange={event => setStep(event.target.value)}>
        <option value="">Semua langkah</option><option value="0">Email pertama</option>{[1,2,3].map(n => <option key={n} value={n}>Follow-up {n}</option>)}</select></label>}
      {!adminEmail && <>
      <label className="grid gap-1 text-xs font-semibold text-slate-700">Sumber prospek<select className={field} value={source}
        onChange={event => change(() => setSource(event.target.value))}>
        <option value="">Semua sumber</option>{Object.entries(sourceLabels).slice(0,10).map(([key,label]) => <option key={key} value={key}>{label}</option>)}</select></label>
      <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={compare}
        onChange={event => change(() => setCompare(event.target.checked))} /> Bandingkan periode</label>
      {data && <span className="self-center text-xs text-slate-600">{data.from} s.d. {data.to}</span>}
      </>}
    </div>
    {adminEmail && <AdminEmailAnalytics days={days} blast={blast} campaignId={campaignId} onCampaignChange={setCampaignId} step={step} revision={reload} />}
    {!adminEmail && error && <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    {message && <p role="status" className="rounded-md bg-emerald-50 p-3 text-sm text-emerald-800">{message}</p>}
    {!adminEmail && !data && !error && (admin ? <PendingSkeleton message="Memuat analitik…" /> : <ConsultantPending message="Memuat analitik…" />)}
    {!adminEmail && current && sales && <>
      {(view === "Ringkasan" || view === "Penjualan") && <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Metric title="Prospek baru" value={number(sales.leads)} note="Kontak CRM yang dibuat dalam periode ini." delta={previous ? sales.leads-previous.sales.leads : undefined}/>
        <Metric title="Deal menang" value={number(sales.won)} note="Peluang yang disepakati pada periode ini." delta={previous ? sales.won-previous.sales.won : undefined}/>
        <Metric title="Nilai deal menang" value={money(sales.dealValue)} note={sales.pricedDeals + " dari " + sales.won + " deal memiliki nilai tercatat."}/>
        <Metric title="Tingkat keberhasilan" value={closeRate} note="Deal menang dibagi semua deal yang sudah diputuskan pada periode ini."/>
      </div>}
      {(view === "Ringkasan" || view === "Penjualan") && <section className={panel}>
        <h2 className="flex items-center gap-2 font-bold text-slate-950"><BarChart3 size={18} /> Peluang aktif saat ini</h2>
        <p className="mb-4 mt-1 text-sm text-slate-600">{number(sales.open)} aktif · {number(sales.overdue)} melewati tenggat tindak lanjut</p>
        <div className="grid gap-2">{pipelineStages.map(([key, text]) => {
          const count = current.pipeline[key] ?? 0;
          return <div className="grid grid-cols-[minmax(85px,1fr)_minmax(60px,3fr)_auto] items-center gap-3 text-sm" key={key}>
            <span>{text}</span><meter aria-label={text} min={0} max={biggest} value={count} className="h-3 w-full accent-[#0b2c6b]" />
            <strong className="min-w-7 text-right tabular-nums">{number(count)}</strong>
          </div>;
        })}</div>
      </section>}
      {(view === "Ringkasan" || view === "Klien") && <div className="grid gap-3 sm:grid-cols-3">
        <Metric title="Klien aktif" value={number(current.clients.active)} note="Akun dengan status aktif saat ini." />
        <Metric title="Klien baru" value={number(current.clients.new)} note="Akun klien yang dimulai selama periode terpilih."
          delta={previous ? current.clients.new - previous.clients.new : undefined} />
        <Metric title="Perlu perhatian" value={number(current.clients.atRisk)} note="Akun dengan status perlu perhatian saat ini." />
      </div>}
      {view === "Referral" && <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Metric title="Referral masuk" value={number(current.referrals.new)} note="Prospek unik melalui referral di periode ini."
          delta={previous ? current.referrals.new - previous.referrals.new : undefined} />
        <Metric title="Terverifikasi" value={number(current.referrals.verified)} note="Atribusi referral sudah tercatat." />
        <Metric title="Sudah ditugaskan" value={number(current.referrals.assigned)} note="Referral baru yang sudah memiliki konsultan." />
        <Metric title="Deal menang" value={number(current.referrals.won)} note="Deal yang disepakati pada periode ini." />
      </div>}
      {view === "Email" && <div className="flex flex-wrap gap-3">
        <label className="grid gap-1 text-xs font-semibold">Langkah<select className={field} value={step} onChange={event => setStep(event.target.value)}>
          <option value="">Semua langkah</option><option value="0">Email pertama</option>{[1,2,3].map(n => <option key={n} value={n}>Follow-up {n}</option>)}</select></label>
      </div>}
      {view === "Kampanye Ads" && <div className="space-y-3">
        <label className="grid w-fit gap-1 text-xs font-semibold">Platform<select className={field} value={platform} onChange={event => setPlatform(event.target.value)}>
          <option value="">Semua platform</option>{Object.entries(platforms).map(([key,label]) => <option key={key} value={key}>{label}</option>)}</select></label>
        <details className={panel}><summary className="cursor-pointer font-semibold">Impor laporan dari platform Ads</summary>
          <p className="my-2 text-sm text-slate-600">Gunakan biaya IDR dan nama kampanye sesuai utm_campaign. Data dengan tanggal, platform, dan kampanye yang sama akan diperbarui. ROAS menunggu data pembayaran terverifikasi.</p>
          <a className="text-sm font-semibold text-[#0b2c6b] underline" download="template-ads.csv"
            href={"data:text/csv;charset=utf-8,"+encodeURIComponent("tanggal,platform,kampanye,impresi,klik,biaya_idr\n")}>Unduh template</a>
          <form className="mt-3 flex flex-wrap items-end gap-3" onSubmit={importAds}>
            <label className="grid max-w-full gap-1 text-xs font-semibold">CSV harian (platform google, meta, linkedin, tiktok, atau other)
              <input className="max-w-full text-sm" required accept=".csv,text/csv" type="file" name="csv"/></label>
            <button className={button} disabled={uploading} type="submit">Simpan laporan Ads</button>
          </form>
        </details>
      </div>}
      <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div>
            <h2 className="font-bold text-slate-950">{tableTitle}</h2>
            {view === "Katalog" && <p className="mt-1 max-w-xl text-sm text-slate-600">
              Berdasarkan program yang dikonfirmasi saat serah terima. Satu deal bisa muncul di beberapa kode.
              Nilai tiap baris hanya mencakup program itu. Biaya tambahan tetap tercatat di total deal.
            </p>}
          </div>
          <button type="button" className={button} disabled={!rows.length} onClick={() => download(columns,rows)}><Download size={16} /> Unduh CSV</button>
        </div>
        <Table columns={columns} rows={rows} />
      </section>
    </>}
  </div>;
}
