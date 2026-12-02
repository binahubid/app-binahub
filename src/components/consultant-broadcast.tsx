"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ChevronDown, Mail, Plus, Send } from "lucide-react";
import { consultantRequest, referralChannelLabels as channels } from "@/lib/consultant-client";
import { ConsultantGrowthNav } from "./consultant-growth-nav";
import { ConsultantPending, PendingSkeleton } from "./consultant-data";
import { prospectEligible, type ProspectList } from "./consultant-prospects";

const url = "/api/konsultan/broadcast";
const tz = "Asia/Jakarta";
const statuses: Record<string, string> = {
  draft: "Draf", scheduled: "Terjadwal", paused: "Dijeda", completed: "Selesai",
  queued: "Menunggu", processing: "Diproses", sent: "Diterima Resend", canceled: "Dihentikan",
  failed: "Gagal", uncertain: "Perlu diperiksa", delivered: "Terkirim ke server tujuan",
  bounced: "Ditolak", complained: "Keluhan spam", suppressed: "Diblokir",
};
const btn = "inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-[#0b2c6b] hover:bg-blue-50 disabled:opacity-50";
const primary = "inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-[#0b2c6b] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50";
const input = "mt-1 min-h-11 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm";
type Step = { step: number; subject: string; body: string; dueAt: string };
type Campaign = { id: string; title: string; destination: string; status: string; created_at: string; steps: Step[];
  ownerName: string; recipients: number; conversions: number; replies: number; counts: Record<string,number> };
type Data = { campaigns: Campaign[]; eligible: number; sender: { name: string; email: string; code: string } | null; configured: boolean };
type Attempt = { id: string; prospectId: string; name: string; step: number; dueAt: string; status: string; reason: string | null; event: string | null };
const label = (step: number) => step ? "Follow-up " + step : "Email pertama";
const dateLabel = (value: string) => new Date(value).toLocaleString("id-ID", { timeZone: tz }) + " WIB";
function toLocal(value: string) {
  return new Date(Date.parse(value) + 7 * 3600000).toISOString().slice(0, 16);
}
function newDraft(): Campaign {
  return { id: crypto.randomUUID(), title: "", destination: "recommendation", status: "draft", created_at: "",
    steps: [{ step: 0, subject: "", body: "", dueAt: toLocal(new Date(Date.now() + 3600000).toISOString()) }],
    ownerName: "", recipients: 0, conversions: 0, replies: 0, counts: {} };
}

export function ConsultantBroadcast({ admin = false }: { admin?: boolean }) {
  const [data, setData] = useState<Data | null>(null);
  const [campaignPage, setCampaignPage] = useState(0);
  const [attemptPage, setAttemptPage] = useState(0);
  const [peoplePage, setPeoplePage] = useState(0);
  const [open, setOpen] = useState("");
  const [results, setResults] = useState<Attempt[]>([]);
  const [people, setPeople] = useState<ProspectList | null>(null);
  const [draft, setDraft] = useState<Campaign | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [everyone, setEveryone] = useState(true);
  const [review, setReview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);
  const [message, setMessage] = useState("");
  const [alert, setAlert] = useState("");
  const scope = admin ? "&scope=admin" : "";

  useEffect(() => {
    const controller = new AbortController();
    void consultantRequest<Data>(url + "?page=" + campaignPage + scope, undefined, "GET", controller.signal)
      .then(setData).catch(error => { if (!controller.signal.aborted) setAlert(error.message); });
    return () => controller.abort();
  }, [campaignPage, reload, scope]);

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    void consultantRequest<{ results: Attempt[] }>(url + "?id=" + open + "&page=" + attemptPage + scope, undefined, "GET", controller.signal)
      .then(result => setResults(result.results)).catch(error => { if (!controller.signal.aborted) setAlert(error.message); });
    return () => controller.abort();
  }, [open, attemptPage, reload, scope]);

  useEffect(() => {
    if (!review || everyone || admin) return;
    const controller = new AbortController();
    void consultantRequest<ProspectList>("/api/konsultan/prospects?page=" + peoplePage, undefined, "GET", controller.signal)
      .then(setPeople).catch(error => { if (!controller.signal.aborted) setAlert(error.message); });
    return () => controller.abort();
  }, [admin, everyone, review, peoplePage]);

  const begin = () => { setDraft(newDraft()); setReview(false); setSelected([]); setEveryone(true); };
  const changeStep = (n: number, patch: Partial<Step>) => setDraft(current => current ? {
    ...current, steps: current.steps.map(step => step.step === n ? { ...step, ...patch } : step),
  } : null);
  function toggleStep(n: number) {
    setDraft(current => {
      if (!current) return null;
      const steps = current.steps.some(step => step.step === n) ? current.steps.filter(step => step.step !== n)
        : [...current.steps, { step: n, subject: "", body: "", dueAt: toLocal(new Date(Date.now() + 86400000 * n).toISOString()) }];
      return { ...current, steps: steps.sort((a, b) => a.step - b.step) };
    });
  }

  async function action(command: unknown, confirmation: string) {
    setAlert(""); setMessage(""); setBusy(true);
    try {
      await consultantRequest(url, command);
      setMessage(confirmation);
      setReload(value => value + 1);
    } catch (error) {
      setAlert(error instanceof Error ? error.message : "Perubahan belum tersimpan.");
    } finally {
      setBusy(false);
    }
  }

  async function submit(kind: "draft" | "schedule" | "test") {
    if (!draft) return;
    setAlert(""); setMessage(""); setBusy(true);
    try {
      const steps = draft.steps.map(step => ({ ...step, dueAt: new Date(step.dueAt + "+07:00").toISOString() }));
      if (!draft.title.trim() || steps.some(step => !step.subject.trim() || !step.body.trim())) {
        throw new Error("Isi nama kampanye, subjek, dan isi setiap email yang aktif.");
      }
      if (steps.some((step, i) => i > 0 && step.dueAt <= steps[i - 1].dueAt)) throw new Error("Jadwalkan follow-up setelah pesan sebelumnya.");
      await consultantRequest(url, { action: "draft", id: draft.id, title: draft.title, destination: draft.destination, steps });
      if (kind === "schedule") {
        await consultantRequest(url, { action: "schedule", id: draft.id, recipients: everyone ? null : selected });
        setDraft(null); setReview(false); setMessage("Broadcast dijadwalkan.");
      } else if (kind === "test") {
        await consultantRequest(url, { action: "test", id: draft.id, step: 0, key: crypto.randomUUID() });
        setMessage("Email uji diterima Resend untuk alamat akun Anda.");
      } else {
        setMessage("Draf tersimpan.");
      }
    } catch (error) {
      setAlert(error instanceof Error ? error.message : "Aksi kampanye gagal.");
    } finally {
      setReload(value => value + 1);
      setBusy(false);
    }
  }

  return <div className="mx-auto max-w-6xl space-y-5">
    {!admin && <ConsultantGrowthNav />}
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div>{!admin && <h1 className="text-3xl font-bold tracking-tight text-slate-950">Kampanye email</h1>}
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">{admin ? "Pantau pengiriman, respons, dan referral dari kampanye konsultan."
          : "Jadwalkan email untuk prospek Anda, lalu pantau pengiriman dan formulir yang masuk dari tautan referral."}</p></div>
      {!admin && <button className={primary} onClick={begin}><Plus size={17}/> Buat broadcast</button>}
    </header>
    {alert && <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-800">{alert}</p>}
    {message && <p role="status" className="rounded-md bg-emerald-50 p-3 text-sm text-emerald-800">{message}</p>}
    {!admin && data && (!data.sender || !data.configured) && <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-900">
      {!data.sender ? "Aktifkan kode referral dan pastikan akses konsultan di AMS sudah aktif sebelum menjadwalkan." : "Koneksi pengiriman belum siap. Hubungi admin BinaHub."}
    </p>}
    {draft && <form onSubmit={event => { event.preventDefault(); setReview(true); }}
      className="space-y-4 rounded-lg border border-slate-200 bg-white p-4 sm:p-6">
      <h2 className="flex gap-2 text-lg font-bold"><Mail size={20} /> Susun broadcast</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-semibold">Nama kampanye<input className={input} required maxLength={150}
          value={draft.title} onChange={event => { setReview(false); setDraft({ ...draft, title: event.target.value }); }} /></label>
        <label className="text-sm font-semibold">Tujuan tautan referral<select className={input} value={draft.destination}
          onChange={event => { setReview(false); setDraft({ ...draft, destination: event.target.value }); }}>
          {Object.entries(channels).filter(([key]) => key !== "booking").map(([key, value]) => <option key={key} value={key}>{value}</option>)}</select></label>
      </div>
      {[0,1,2,3].map(n => {
        const step = draft.steps.find(step => step.step === n);
        return <section key={n} className="rounded-md border border-slate-200 p-3 sm:p-4">
          <div className="flex items-center justify-between gap-2"><h3 className="font-semibold">{label(n)}</h3>
            {!!n && <label className="inline-flex min-h-8 items-center gap-2 text-sm"><input type="checkbox" checked={Boolean(step)}
              onChange={() => { setReview(false); toggleStep(n); }} /> Aktifkan</label>}</div>
          {step && <div className="mt-3 grid gap-3 sm:grid-cols-[minmax(0,1fr)_15rem]">
            <label className="text-sm font-semibold">Subjek<input className={input} required maxLength={150} value={step.subject}
              onChange={event => { setReview(false); changeStep(n, { subject: event.target.value }); }} /></label>
            <label className="text-sm font-semibold">Jadwal (WIB)<input className={input} type="datetime-local" required value={step.dueAt}
              onChange={event => { setReview(false); changeStep(n, { dueAt: event.target.value }); }} /></label>
            <label className="text-sm font-semibold sm:col-span-full">Isi email<textarea className={input} rows={4} required maxLength={3500} value={step.body}
              onChange={event => { setReview(false); changeStep(n, { body: event.target.value }); }} /></label>
          </div>}
        </section>;
      })}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={btn} onClick={() => { setDraft(null); setReview(false); }}>Tutup</button>
        <button type="button" className={btn} disabled={busy} onClick={() => void submit("draft")}>Simpan draf</button>
        <button type="submit" className={primary} disabled={busy}>Tinjau broadcast</button>
      </div>
      {review && <section className="space-y-3 rounded-md border border-blue-200 bg-blue-50 p-4" aria-labelledby="broadcast-review">
        <h3 id="broadcast-review" className="font-bold">Pratinjau dan penerima</h3>
        {data?.sender && <p className="break-all text-sm">Dari {data.sender.name} | BinaHub &lt;connects@binahub.id&gt; · Balasan ke {data.sender.email}</p>}
        <p className="text-sm">Tombol email membuka {channels[draft.destination]} dengan kode referral Anda.</p>
        <ol className="space-y-1 text-sm">{draft.steps.map(step => <li key={step.step}><details>
          <summary className="cursor-pointer py-1"><strong>{label(step.step)}</strong> · {dateLabel(step.dueAt + "+07:00")} · {step.subject}</summary>
          <p className="whitespace-pre-wrap break-words rounded-md bg-white p-3">{step.body}</p></details></li>)}</ol>
        <fieldset className="space-y-2 text-sm"><legend className="font-semibold">Penerima yang sudah memberi izin</legend>
          <label className="block"><input type="radio" name="recipients" checked={everyone} onChange={() => setEveryone(true)} /> Semua yang memenuhi syarat {data ? "(" + data.eligible + ")" : ""}</label>
          <label className="block"><input type="radio" name="recipients" checked={!everyone} onChange={() => setEveryone(false)} /> Pilih prospek tertentu</label>
          {!everyone && <>
            <p>{selected.length} dipilih</p>
            {(people?.prospects ?? []).filter(prospectEligible).map(row => <label key={row.id} className="block break-words">
              <input type="checkbox" checked={selected.includes(row.id)} onChange={() => setSelected(list => list.includes(row.id)
                ? list.filter(id => id !== row.id) : [...list, row.id])} /> {row.name} · {row.email}</label>)}
            {people && !people.prospects.some(prospectEligible) && <p>Tidak ada penerima yang memenuhi syarat di halaman ini.</p>}
            {people && people.total > 30 && <div className="flex gap-2"><button type="button" className={btn} disabled={!peoplePage}
              onClick={() => setPeoplePage(peoplePage - 1)}>Sebelumnya</button><button type="button" className={btn}
              disabled={(peoplePage + 1) * 30 >= people.total} onClick={() => setPeoplePage(peoplePage + 1)}>Berikutnya</button></div>}
          </>}
        </fieldset>
        <div className="flex flex-wrap gap-2"><button type="button" className={btn} disabled={busy || !data?.sender || !data.configured}
          onClick={() => void submit("test")}>Kirim uji ke akun saya</button>
          <button type="button" className={primary} disabled={busy || !data?.sender || !data.configured || (everyone ? !data?.eligible : !selected.length)}
            onClick={() => void submit("schedule")}><Send size={16} /> Jadwalkan broadcast</button></div>
      </section>}
    </form>}
    {!data && !alert && (admin ? <PendingSkeleton message="Memuat kampanye…" /> : <ConsultantPending message="Memuat kampanye…" />)}
    {data && <section className="rounded-lg border border-slate-200 bg-white p-4 sm:p-6">
      <div className="flex items-center justify-between gap-3"><h2 className="text-lg font-bold">{admin ? "Kampanye konsultan" : "Kampanye saya"}</h2>
        <button className={btn} onClick={() => setReload(value => value + 1)}>Perbarui</button></div>
      {!data.campaigns.length && <p className="mt-4 text-sm text-slate-600">Belum ada kampanye di halaman ini.</p>}
      <div className="mt-4 divide-y divide-slate-200">
        {data.campaigns.map(campaign => <article key={campaign.id} className="space-y-3 py-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0"><p className="text-xs font-semibold uppercase tracking-wide text-[#0b2c6b]">{statuses[campaign.status]}</p>
              <h3 className="break-words font-bold">{campaign.title}</h3>
              <p className="text-sm text-slate-600">{admin && campaign.ownerName + " · "}{campaign.recipients} penerima · {campaign.conversions} kontak mengisi · {campaign.replies} balasan dicatat</p></div>
            <div className="flex flex-wrap gap-2">
              {campaign.status === "draft" && !admin && <button className={btn} onClick={() => {
                setDraft({ ...campaign, steps: campaign.steps.map(step => ({ ...step, dueAt: toLocal(step.dueAt) })) });
                setReview(false); setEveryone(true); setSelected([]);
              }}>Lanjutkan draf</button>}
              {campaign.status === "scheduled" && <button className={btn} disabled={busy}
                onClick={() => void action({ action: "pause", id: campaign.id }, "Broadcast dijeda.")}>Jeda</button>}
              {campaign.status === "paused" && !admin && <button className={btn} disabled={busy}
                onClick={() => void action({ action: "resume", id: campaign.id }, "Broadcast dilanjutkan.")}>Lanjutkan</button>}
              {campaign.status !== "draft" && <button className={btn} aria-expanded={open === campaign.id} onClick={() => {
                setOpen(open === campaign.id ? "" : campaign.id); setAttemptPage(0); setResults([]);
              }}>Status pengiriman <ChevronDown size={16} /></button>}
            </div>
          </div>
          {campaign.status !== "draft" && <p className="text-sm text-slate-600">
            {Object.entries(campaign.counts).map(([status, count]) => count + " " + statuses[status].toLowerCase()).join(" · ")}</p>}
          {open === campaign.id && <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
            {!admin && campaign.status === "paused" && <form className="mb-3 flex flex-wrap items-end gap-2" onSubmit={event => {
              event.preventDefault();
              const values = new FormData(event.currentTarget);
              void action({ action: "reschedule", id: campaign.id, step: Number(values.get("step")),
                dueAt: new Date(String(values.get("dueAt")) + "+07:00").toISOString() }, "Pesan yang masih menunggu berhasil dijadwalkan ulang.");
            }}>
              <label className="text-sm font-semibold">Langkah<select name="step" className={input}>
                {campaign.steps.map(step => <option key={step.step} value={step.step}>{label(step.step)}</option>)}
              </select></label>
              <label className="text-sm font-semibold">Jadwal baru (WIB)<input name="dueAt" type="datetime-local" className={input} required /></label>
              <button type="submit" className={btn} disabled={busy}>Ubah jadwal pesan menunggu</button>
            </form>}
            {!admin && <p className="mb-2 text-sm text-slate-600">Balasan masuk ke email konsultan. Catat balasan di sini untuk menghentikan follow-up.</p>}
            {!results.length && <p className="text-sm text-slate-600">Belum ada hasil di halaman ini.</p>}
            {results.map(row => <div key={row.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 py-2 text-sm">
              <div className="min-w-0"><strong className="break-words">{row.name}</strong> · {label(row.step)}
                <p className="text-slate-600">{statuses[row.event || row.status]} · {dateLabel(row.dueAt)}{row.reason ? " · " + row.reason : ""}</p></div>
              {!admin && row.status === "sent" && row.step === 0 && <button type="button" className={btn} disabled={busy}
                onClick={() => void action({ action: "stop", id: campaign.id, prospectId: row.prospectId }, "Balasan dicatat. Jadwal yang masih menunggu dihentikan.")}>Catat balasan</button>}
            </div>)}
            {(attemptPage > 0 || results.length === 50) && <div className="mt-2 flex gap-2"><button className={btn} disabled={!attemptPage}
              onClick={() => setAttemptPage(attemptPage - 1)}>Sebelumnya</button><button className={btn} disabled={results.length !== 50}
              onClick={() => setAttemptPage(attemptPage + 1)}>Berikutnya</button></div>}
          </div>}
        </article>)}
      </div>
      {(campaignPage > 0 || data.campaigns.length === 20) && <div className="flex gap-2"><button className={btn} disabled={!campaignPage}
        onClick={() => setCampaignPage(campaignPage - 1)}>Sebelumnya</button><button className={btn} disabled={data.campaigns.length !== 20}
        onClick={() => setCampaignPage(campaignPage + 1)}>Berikutnya</button></div>}
    </section>}
    {!admin && <Link className="text-sm font-semibold text-[#0b2c6b] underline underline-offset-4" href="/konsultan/prospects">Kelola Prospek Saya</Link>}
  </div>;
}
