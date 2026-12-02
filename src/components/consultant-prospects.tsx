"use client";

import { useEffect, useState, type FormEvent } from "react";
import { ContactRound, FileUp, Plus } from "lucide-react";
import Link from "next/link";
import { consultantRequest, stageLabels } from "@/lib/consultant-client";
import { parseCsvRows } from "@/app/admin/_lib/prospect-import";
import { ConsultantGrowthNav } from "./consultant-growth-nav";
import { ConsultantPending } from "./consultant-data";

export type Prospect = {
  id: string; name: string; email: string | null; company: string; source: string;
  stage: "new" | "nurturing"; consent_at: string | null; consent_source: string | null;
  opted_out_at: string | null; suppressed: boolean; lead?: { id: string; stage: string } | null;
};
export type ProspectList = { success: true; total: number; prospects: Prospect[] };
export const prospectEligible = (row: Prospect) => Boolean(row.email && row.consent_at && !row.opted_out_at && !row.suppressed);
const endpoint = "/api/konsultan/prospects";
const empty = { name: "", email: "", company: "", source: "" };
const field = "mt-1 min-h-11 w-full rounded-md border border-slate-300 bg-white px-3 text-sm";
const button = "inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-[#0b2c6b] hover:bg-blue-50 disabled:opacity-50";
const primary = "inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-[#0b2c6b] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50";

export function ConsultantProspects() {
  const [data, setData] = useState<ProspectList | null>(null);
  const [form, setForm] = useState(empty);
  const [page, setPage] = useState(0);
  const [reload, setReload] = useState(0);
  const [busy, setBusy] = useState(false);
  const [alert, setAlert] = useState("");
  const [message, setMessage] = useState("");
  const [edit, setEdit] = useState<Prospect | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void consultantRequest<ProspectList>(endpoint + "?page=" + page, undefined, "GET", controller.signal)
      .then(setData).catch(error => { if (!controller.signal.aborted) setAlert(error.message); });
    return () => controller.abort();
  }, [page, reload]);

  async function save(input: unknown, message: string, firstPage = false) {
    setBusy(true); setAlert(""); setMessage("");
    try {
      const reply = await consultantRequest<{ added?: number }>(endpoint, input);
      setMessage(reply.added === undefined ? message : reply.added + " prospek ditambahkan.");
      if (firstPage) { setForm(empty); setPage(0); }
      setEdit(null);
      setReload(value => value + 1);
    } catch (error) {
      setAlert(error instanceof Error ? error.message : "Perubahan belum tersimpan.");
    } finally {
      setBusy(false);
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    void save({ action: "add", records: [{ ...form, email: form.email || null }] }, "", true);
  }

  async function importFile(file?: File) {
    if (!file) return;
    try {
      if (file.size > 30000) throw new Error("Gunakan CSV maksimal 30 KB per file.");
      const [head, ...rows] = parseCsvRows((await file.text()).replace(/^\uFEFF/, ""));
      if (!head || head.join(",").toLowerCase() !== "nama,email,perusahaan,sumber" || !rows.length
        || rows.length > 100 || rows.some(row => row.length !== 4 || !row[0] || !row[3])) {
        throw new Error("Gunakan format pada template CSV dan isi nama serta sumber di setiap baris. Maksimal 100 baris.");
      }
      await save({ action: "add", records: rows.map(([name, email, company, source]) => ({
        name, email: email || null, company, source,
      })) }, "", true);
    } catch (error) {
      setAlert(error instanceof Error ? error.message : "CSV belum dapat dibaca.");
    }
  }

  return <div className="mx-auto max-w-6xl space-y-6">
    <ConsultantGrowthNav />
    <header>
      <p className="text-sm font-semibold text-[#0b2c6b]">Ruang penjualan</p>
      <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-950">Prospek Saya</h1>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">Simpan kontak yang Anda temukan dan catat izin saat mereka bersedia menerima email.</p>
    </header>
    {alert && <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-800">{alert}</p>}
    {message && <p role="status" className="rounded-md bg-emerald-50 p-3 text-sm text-emerald-800">{message}</p>}
    <section className="rounded-lg border border-slate-200 bg-white p-4 sm:p-6">
      <h2 className="flex items-center gap-2 text-lg font-bold text-slate-950"><Plus size={18} /> Tambah prospek</h2>
      <form onSubmit={submit} className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {([{ key: "name", label: "Nama", required: true }, { key: "email", label: "Email (opsional)", required: false },
          { key: "company", label: "Perusahaan (opsional)", required: false },
          { key: "source", label: "Asal kontak", required: true }] as const).map(({ key, label, required }) =>
          <label key={key} className="text-sm font-semibold">{label}<input className={field} required={required}
            type={key === "email" ? "email" : "text"} maxLength={key === "source" ? 180 : key === "email" ? 254 : 200}
            placeholder={key === "source" ? "Contoh: Pertemuan komunitas HR" : undefined}
            value={form[key]} onChange={event => setForm(previous => ({ ...previous, [key]: event.target.value }))} /></label>)}
        <button className={primary + " w-fit"} disabled={busy} type="submit">Simpan prospek</button>
      </form>
      <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-slate-200 pt-4">
        <label className={button + " relative cursor-pointer focus-within:ring-2 focus-within:ring-blue-700"}><FileUp size={17} /> Impor CSV
          <input className="sr-only" type="file" accept=".csv,text/csv" disabled={busy} onChange={event => {
            void importFile(event.target.files?.[0]); event.target.value = "";
          }} /></label>
        <a className="text-sm font-semibold text-[#0b2c6b] underline underline-offset-4" download="template-prospek.csv"
          href={"data:text/csv;charset=utf-8," + encodeURIComponent("nama,email,perusahaan,sumber\n")}>Unduh template</a>
        <span className="text-sm text-slate-600">Izin email dicatat setelah impor.</span>
      </div>
    </section>
    {!data && !alert && <ConsultantPending message="Memuat daftar prospek…" />}
    {data && <section className="rounded-lg border border-slate-200 bg-white p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="flex items-center gap-2 text-lg font-bold"><ContactRound size={19} /> Kontak Anda</h2>
        <p className="text-sm text-slate-600">{data.total} prospek</p></div>
      {!data.prospects.length && <p className="mt-4 text-sm text-slate-600">Daftar Anda masih kosong. Tambahkan kontak secara manual atau impor CSV.</p>}
      <div className="mt-3 divide-y divide-slate-200">
        {data.prospects.map(row => <div key={row.id} className="grid items-start gap-3 py-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-center">
          <div className="min-w-0"><p className="break-words font-semibold">{row.name}</p>
            <p className="mt-1 break-words text-sm text-slate-600">{[row.company, row.email].filter(Boolean).join(" · ") || "Kontak tanpa email"}</p></div>
          <div><p className="break-words text-sm text-slate-700">{row.source}</p>
            <span className={`mt-1 inline-block rounded-md px-2 py-1 text-xs font-semibold ${prospectEligible(row) ? "bg-emerald-50 text-emerald-800" : "bg-slate-100 text-slate-700"}`}>
              {row.suppressed || row.opted_out_at ? "Berhenti berlangganan" : prospectEligible(row) ? "Siap menerima email" : row.stage === "nurturing" ? "Sedang dibina" : "Baru"}</span>
            {row.lead && <Link className="mt-1 block text-sm font-semibold text-[#0b2c6b] underline underline-offset-4"
              href={"/konsultan/clients/" + row.lead.id}>Peluang · {stageLabels[row.lead.stage] || row.lead.stage}</Link>}
          </div>
          <button type="button" className={button + " w-fit"} onClick={() => setEdit(edit?.id === row.id ? null : row)} aria-expanded={edit?.id === row.id}>Kelola kontak</button>
          {edit?.id === row.id && <div className="space-y-3 rounded-md border border-slate-200 p-3 sm:col-span-full">
            <div className="flex flex-wrap gap-2">
              <button type="button" className={button} disabled={busy} onClick={() => void save({ action: "stage", id: row.id,
                stage: row.stage === "nurturing" ? "new" : "nurturing" }, "Tahap prospek disimpan.")}>
                {row.stage === "nurturing" ? "Tandai Baru" : "Tandai Sedang dibina"}</button>
              {row.email && !row.opted_out_at && !row.suppressed && <button type="button" className={button} disabled={busy}
                onClick={() => void save({ action: "optOut", id: row.id }, "Pengiriman ke kontak ini dihentikan.")}>Hentikan email</button>}
            </div>
            {!row.email && <form className="flex flex-wrap items-end gap-2" onSubmit={event => {
              event.preventDefault();
              const values = new FormData(event.currentTarget);
              void save({ action: "addEmail", id: row.id, email: values.get("email") }, "Alamat email disimpan.");
            }}>
              <label className="text-sm font-semibold">Alamat email<input name="email" className={field} type="email" maxLength={254} required /></label>
              <button type="submit" className={button} disabled={busy}>Tambah email</button>
            </form>}
            {row.consent_at && <p className="text-sm text-slate-600">Izin tercatat {new Date(row.consent_at).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })} WIB · {row.consent_source}</p>}
            {row.email && !row.suppressed && <form className="grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_auto]"
              onSubmit={event => {
                event.preventDefault();
                const values = new FormData(event.currentTarget);
                void save({ action: "consent", id: row.id,
                  at: new Date(String(values.get("at")) + "+07:00").toISOString(), evidence: values.get("evidence") }, "Izin email disimpan.");
              }}>
              <label className="text-sm font-semibold">Tanggal dan jam persetujuan (WIB)<input name="at" className={field} type="datetime-local" required /></label>
              <label className="text-sm font-semibold">Bukti persetujuan<input name="evidence" className={field} required minLength={5} maxLength={500}
                placeholder="Contoh: Klien meminta informasi lewat email pada pertemuan 2 Desember" /></label>
              <label className="text-sm sm:col-span-full"><input className="mr-2" type="checkbox" required />Kontak ini menyatakan bersedia menerima email kampanye BinaHub dari saya.</label>
              <button type="submit" className={primary} disabled={busy}>Catat izin email</button>
            </form>}
          </div>}
        </div>)}
      </div>
      {data.total > 30 && <div className="mt-3 flex items-center gap-3"><button className={button} disabled={!page} onClick={() => setPage(page - 1)}>Sebelumnya</button>
        <span className="text-sm">Halaman {page + 1}</span><button className={button} disabled={(page + 1) * 30 >= data.total} onClick={() => setPage(page + 1)}>Berikutnya</button></div>}
    </section>}
  </div>;
}
