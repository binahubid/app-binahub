import { useEffect, useState } from "react";
import { consultantRequest } from "@/lib/consultant-client";

const stageLabels = {
  no_click: "Belum ada klik",
  clicked: "Tautan diklik",
  opened: "Formulir dibuka",
  questions: "Mengisi indikator",
  context: "Konteks strategis",
  organization: "Profil organisasi",
  contact: "Kontak laporan",
  submitted: "Diagnosis dikirim",
};
type Stage = keyof typeof stageLabels;
type ProgressResponse = {
  counts: { sent: number; clicked: number; opened: number; answered: number; submitted: number };
  rows: { id: string; name: string; email: string; company: string | null; campaignName: string; stage: Stage; answered: number | null; at: string | null }[];
  page: number; pageSize: number; total: number;
};

const countLabels = {
  sent: "Diterima Resend",
  clicked: "Klik tautan",
  opened: "Buka formulir",
  answered: "Mulai menjawab",
  submitted: "Diagnosis dikirim",
};
const number = new Intl.NumberFormat("id-ID");
const timestamp = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" });
const control = "min-h-11 rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-800 disabled:opacity-50";

export function OutboundDiagnosisProgress({ days, campaignId, revision }: { days: string; campaignId: string; revision: number }) {
  const [stage, setStage] = useState("all");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<{ key: string; data?: ProgressResponse; error?: string }>();
  const params = new URLSearchParams({ days, stage, page: String(page) });
  if (campaignId) params.set("campaignId", campaignId);
  const url = "/api/admin/acquisition/email/diagnosis-progress?" + params;
  const key = revision + ":" + url;
  const current = result?.key === key ? result : undefined;
  const data = current?.data;

  useEffect(() => {
    const controller = new AbortController();
    const timeout = setTimeout(() => {
      controller.abort();
      setResult({ key, error: "Progres terlalu lama dimuat. Gunakan tombol Perbarui untuk mencoba lagi." });
    }, 30000);
    void consultantRequest<ProgressResponse>(url, undefined, "GET", controller.signal)
      .then(value => {
        if (controller.signal.aborted) return;
        if (!value?.counts || !Array.isArray(value.rows)) throw new Error("Progres belum tersedia.");
        setResult({ key, data: value });
      })
      .catch(() => {
        if (!controller.signal.aborted) setResult({ key, error: "Progres belum dapat dimuat. Gunakan tombol Perbarui untuk mencoba lagi." });
      })
      .finally(() => clearTimeout(timeout));
    return () => { clearTimeout(timeout); controller.abort(); };
  }, [key, url]);

  return <section className="mt-5 overflow-hidden rounded-xl border border-slate-200 bg-white" aria-labelledby="outbound-team-progress-title">
    <div className="flex flex-wrap items-end justify-between gap-4 p-4 sm:p-5">
      <div>
        <h2 id="outbound-team-progress-title" className="font-bold text-slate-950">Progres Diagnosis Tim</h2>
        <p className="mt-1 max-w-xl text-xs leading-5 text-slate-600">Lihat tahap terjauh tiap penerima email. Angka dihitung per penerima di setiap kampanye.</p>
      </div>
      <label className="grid gap-1 text-xs font-semibold text-slate-700">Tahap pengisian
        <select className={control} value={stage} onChange={event => { setStage(event.target.value); setPage(1); }}>
          <option value="all">Semua tahap</option>
          {Object.entries(stageLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
    </div>
    {!current && <p role="status" className="px-5 pb-5 text-sm text-slate-600">Memuat progres diagnosis…</p>}
    {current?.error && <p role="alert" className="mx-5 mb-5 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{current.error}</p>}
    {data && <>
      <dl className="mx-4 mb-4 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-slate-200 bg-slate-200 sm:mx-5 sm:grid-cols-5">
        {(Object.keys(countLabels) as Array<keyof typeof countLabels>).map(metric => <div className="bg-slate-50 p-3" key={metric}>
          <dt className="text-xs text-slate-600">{countLabels[metric]}</dt>
          <dd className="mt-1 text-xl font-semibold text-[#0B2C6B] tabular-nums">{number.format(data.counts[metric])}</dd>
        </div>)}
      </dl>
      {data.rows.length > 0 ? <div className="overflow-x-auto" role="region" aria-label="Progres per penerima" tabIndex={0}>
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-slate-700"><tr>
            {["Penerima", "Kampanye", "Tahap terjauh", "Indikator terjawab", "Aktivitas terakhir (WIB)"].map(label => <th scope="col" className="whitespace-nowrap px-4 py-3" key={label}>{label}</th>)}
          </tr></thead>
          <tbody className="divide-y divide-slate-100">{data.rows.map(row => <tr key={row.id}>
            <th scope="row" className="min-w-44 break-all px-4 py-3 font-medium text-slate-950">
              {row.name || row.email}{row.name && <span className="mt-1 block font-normal text-slate-600">{row.email}</span>}
              {row.company && <span className="mt-1 block break-words font-normal text-slate-600">{row.company}</span>}
            </th>
            <td className="whitespace-nowrap px-4 py-3">{row.campaignName}</td>
            <td className="whitespace-nowrap px-4 py-3">
              <span className={`rounded-md px-2 py-1 ${row.stage === "submitted" ? "bg-emerald-50 text-emerald-800" : "bg-slate-100 text-slate-700"}`}>{stageLabels[row.stage]}</span>
            </td>
            <td className="whitespace-nowrap px-4 py-3 tabular-nums">{row.answered === null ? "—" : `${row.answered} / 49`}</td>
            <td className="whitespace-nowrap px-4 py-3">{row.at ? timestamp.format(new Date(row.at)) : "—"}</td>
          </tr>)}</tbody>
        </table>
      </div> : <p className="px-5 pb-4 text-sm text-slate-600">Belum ada penerima yang sesuai dengan filter.</p>}
      {(data.total > data.pageSize || page > 1) && <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 p-4 text-xs text-slate-600">
        <span>Halaman {data.page} dari {Math.max(1, Math.ceil(data.total / data.pageSize))}</span>
        <div className="flex gap-2">
          <button type="button" className={control} disabled={page <= 1} onClick={() => setPage(currentPage => currentPage - 1)}>Sebelumnya</button>
          <button type="button" className={control} disabled={page * data.pageSize >= data.total} onClick={() => setPage(currentPage => currentPage + 1)}>Berikutnya</button>
        </div>
      </div>}
    </>}
  </section>;
}
