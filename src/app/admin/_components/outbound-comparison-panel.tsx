"use client";

import { useState, type FormEvent } from "react";
import { BarChart3 } from "lucide-react";

type Action = (url: string, init?: RequestInit) => Promise<unknown>;
type Source = "apollo" | "sellbird";
type Campaign = { id: string; name: string; channel: string; status: string };
type Group = {
  campaignId: string; label: Source; campaignName: string;
  imported: number; approved: number; sent: number; positive: number; meetings: number;
  researchMinutes: number | null; costIdr: number | null;
};
type Recipient = {
  id: string; name: string; email: string; company: string | null; label: Source;
  shared: boolean; positiveReply: boolean; meetingBooked: boolean;
};
type ComparisonData = {
  comparisons: { id: string; name: string }[];
  selectedId: string | null;
  usedCampaignIds: string[];
  summary: {
    groups: Group[]; recipients: Recipient[]; sharedCount: number; sharedSent: number;
    sharedPositive: number; sharedMeetings: number;
    sharedAddresses: { email: string; queuedFrom: Source | null }[];
  } | null;
};

const endpoint = "/api/admin/acquisition/compare";
const sourceNames = { apollo: "Apollo Manual", sellbird: "SellBird" } as const;
const input = "mt-1.5 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900";
const button = "inline-flex min-h-11 items-center justify-center rounded-lg bg-[#0B2C6B] px-4 text-sm font-semibold text-white disabled:opacity-50";
const secondary = "inline-flex min-h-11 items-center justify-center rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-[#0B2C6B] disabled:opacity-50";
const number = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 });
const percent = (numerator: number, denominator: number) => denominator ? `${number.format(numerator / denominator * 100)}%` : "—";

export function OutboundComparisonPanel({ campaigns, onAction }: { campaigns: Campaign[]; onAction: Action }) {
  const [data, setData] = useState<ComparisonData | null>(null);
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [targetId, setTargetId] = useState("");
  const [searched, setSearched] = useState("");
  const available = campaigns.filter((campaign) => campaign.channel === "email"
    && ["approved", "active"].includes(campaign.status) && !data?.usedCampaignIds.includes(campaign.id));

  async function request(id?: string | null, payload?: object) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      let selectedId = id;
      if (payload) {
        const result = await onAction(endpoint, { method: "POST", body: JSON.stringify(payload) }) as { id?: string };
        selectedId = result.id ?? id;
        if (result.id) setCreating(false);
        setNotice("Perubahan tersimpan.");
      }
      const query = selectedId ? `?id=${encodeURIComponent(selectedId)}` : "";
      const result = await onAction(endpoint + query) as ComparisonData;
      setData(result);
      if (result.selectedId !== data?.selectedId) {
        setTargetId("");
        setSearched("");
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Perbandingan sementara belum tersedia.");
    } finally {
      setBusy(false);
    }
  }

  function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const apollo = fields.get("apollo");
    const sellbird = fields.get("sellbird");
    if (apollo === sellbird) {
      setError("Pilih dua kampanye yang berbeda.");
      return;
    }
    void request(null, { action: "create", name: fields.get("name"), apollo, sellbird });
  }

  const summary = data?.summary;
  const comparisonId = data?.selectedId;
  const selected = summary?.recipients.find((entry) => entry.id === targetId);
  const visibleRecipients = summary?.recipients.filter((entry) =>
    `${entry.name} ${entry.email} ${entry.company ?? ""}`.toLowerCase().includes(searched.trim().toLowerCase())) ?? [];
  const metrics: { label: string; value: (group: Group) => string }[] = [
    { label: "Prospek unik", value: (group) => number.format(group.imported) },
    { label: "Lolos tinjauan", value: (group) => `${number.format(group.approved)} · ${percent(group.approved, group.imported)}` },
    { label: "Diterima penyedia email", value: (group) => number.format(group.sent) },
    { label: "Balasan positif", value: (group) => `${number.format(group.positive)} · ${percent(group.positive, group.sent)}` },
    { label: "Meeting dijadwalkan", value: (group) => `${number.format(group.meetings)} · ${percent(group.meetings, group.sent)}` },
    { label: "Menit riset per prospek yang lolos", value: (group) => group.researchMinutes !== null && group.approved ? number.format(group.researchMinutes / group.approved) : "—" },
    { label: "Biaya per prospek yang lolos", value: (group) => group.costIdr !== null && group.approved ? `Rp${number.format(group.costIdr / group.approved)}` : "—" },
  ];

  return <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
    <button type="button" aria-expanded={open} aria-controls="outbound-comparison" onClick={() => {
      setOpen(!open);
      if (!open && !data && !busy) void request();
    }} className="flex min-h-14 w-full items-center justify-between gap-3 px-4 py-3 text-left text-sm font-semibold text-slate-900 sm:px-5">
      <span className="flex items-center gap-2"><BarChart3 size={17} aria-hidden="true" /> Bandingkan sumber prospek</span>
      <span className="text-xs font-medium text-[#0B2C6B]">{open ? "Tutup" : "Buka"}</span>
    </button>
    {open && <div id="outbound-comparison" aria-busy={busy} className="space-y-5 border-t border-slate-200 p-4 sm:p-5">
      <p className="text-sm text-slate-600">Pasangkan kampanye Apollo Manual dan SellBird. Gunakan segmen, template, pengirim, dan periode kirim yang sama.</p>
      {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-900">{error}</p>}
      {busy && <p role="status" className="text-sm text-slate-600">Memproses perbandingan…</p>}
      {!busy && notice && <p role="status" className="text-sm text-emerald-800">{notice}</p>}
      <div className="flex flex-wrap items-end gap-2">
        {data?.comparisons.length ? <label className="min-w-48 flex-1 text-sm font-semibold">Perbandingan
          <select className={input} value={data.selectedId ?? ""} disabled={busy} onChange={(event) => void request(event.currentTarget.value)}>
            {data.comparisons.map((comparison) => <option key={comparison.id} value={comparison.id}>{comparison.name}</option>)}
          </select>
        </label> : null}
        <button className={secondary} type="button" disabled={busy} onClick={() => void request(data?.selectedId)}>Perbarui</button>
        {data && <button className={button} type="button" disabled={busy} onClick={() => setCreating(!creating)}>{creating ? "Tutup formulir" : "Buat perbandingan"}</button>}
      </div>
      {data && !data.comparisons.length && !creating && <p className="text-sm text-slate-600">Belum ada perbandingan. Hubungkan dua kampanye email sebelum email pertama masuk antrean.</p>}
      {creating && <form onSubmit={create} className="space-y-3 rounded-xl bg-slate-50 p-4">
        {available.length < 2 ? <p className="text-sm text-slate-600">Siapkan dua kampanye email berstatus Disetujui atau Aktif yang belum dipasangkan.</p> : <>
          <label className="block text-sm font-semibold">Nama perbandingan
            <input name="name" className={input} required minLength={3} maxLength={150} placeholder="Contoh: Pengembangan supervisor" disabled={busy} />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            {(["apollo", "sellbird"] as const).map((source) => <label key={source} className="text-sm font-semibold">{sourceNames[source]}
              <select name={source} className={input} defaultValue="" required disabled={busy}>
                <option value="" disabled>Pilih kampanye</option>
                {available.map((campaign) => <option key={campaign.id} value={campaign.id}>{campaign.name}</option>)}
              </select>
            </label>)}
          </div>
          <button className={button} disabled={busy}>Simpan pasangan kampanye</button>
        </>}
      </form>}
      {summary && comparisonId && <>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead><tr className="border-b border-slate-200 bg-slate-50">
              <th scope="col" className="px-3 py-3">Hasil</th>
              {summary.groups.map((group) => <th key={group.campaignId} scope="col" className="px-3 py-3 text-[#0B2C6B]">{sourceNames[group.label]}<span className="mt-1 block break-words text-xs font-normal text-slate-600">{group.campaignName}</span></th>)}
            </tr></thead>
            <tbody>{metrics.map((metric) => <tr key={metric.label} className="border-b border-slate-100">
              <th scope="row" className="px-3 py-2.5 font-medium text-slate-700">{metric.label}</th>
              {summary.groups.map((group) => <td key={group.campaignId} className="px-3 py-2.5 tabular-nums">{metric.value(group)}</td>)}
            </tr>)}</tbody>
          </table>
        </div>
        <details className="rounded-xl bg-slate-50 px-4 py-3">
          <summary className="cursor-pointer text-sm font-semibold">Ditemukan keduanya · {number.format(summary.sharedCount)}</summary>
          <p className="mt-2 text-sm text-slate-600">Kontak bersama dihitung terpisah. {summary.sharedSent} diterima penyedia, {summary.sharedPositive} balasan positif, {summary.sharedMeetings} meeting.</p>
          {!!summary.sharedAddresses.length && <ul className="mt-3 max-h-48 space-y-1 overflow-y-auto text-sm">
            {summary.sharedAddresses.map((contact) => <li key={contact.email} className="break-all">{contact.email} · {contact.queuedFrom ? sourceNames[contact.queuedFrom] : "Belum masuk antrean"}</li>)}
          </ul>}
          {summary.sharedCount > summary.sharedAddresses.length && <p className="mt-2 text-xs text-slate-600">Daftar ini menampilkan 100 kontak pertama.</p>}
        </details>
        <details className="rounded-xl border border-slate-200 px-4 py-3">
          <summary className="cursor-pointer text-sm font-semibold">Catat waktu dan biaya riset</summary>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            {summary.groups.map((group) => <form key={`${group.campaignId}:${group.researchMinutes}:${group.costIdr}`} className="space-y-2" onSubmit={(event) => {
              event.preventDefault();
              const fields = new FormData(event.currentTarget);
              const researchMinutes = fields.get("minutes");
              const costIdr = fields.get("cost");
              void request(comparisonId, { action: "effort", comparisonId, campaignId: group.campaignId,
                researchMinutes: researchMinutes === "" ? null : Number(researchMinutes), costIdr: costIdr === "" ? null : Number(costIdr) });
            }}>
              <h4 className="text-sm font-semibold">{sourceNames[group.label]}</h4>
              <label className="block text-sm">Total menit riset<input name="minutes" type="number" min={0} max={1000000} defaultValue={group.researchMinutes ?? ""} className={input} disabled={busy} /></label>
              <label className="block text-sm">Total biaya (Rp)<input name="cost" type="number" min={0} max={1000000000000} defaultValue={group.costIdr ?? ""} className={input} disabled={busy} /></label>
              <button className={secondary} disabled={busy}>Simpan catatan {sourceNames[group.label]}</button>
            </form>)}
          </div>
        </details>
        {summary.recipients.length > 0 && <details className="rounded-xl border border-slate-200 px-4 py-3">
          <summary className="cursor-pointer text-sm font-semibold">Catat balasan atau meeting</summary>
          <div className="mt-3 space-y-3">
            <p className="text-sm text-slate-600">Pilih dari hingga 100 kontak terakhir yang emailnya diterima penyedia.</p>
            <label className="block text-sm">Cari kontak<input className={input} type="search" value={searched} onChange={(event) => {
              setSearched(event.target.value);
              setTargetId("");
            }} /></label>
            <label className="block text-sm">Kontak<select className={input} value={targetId} onChange={(event) => setTargetId(event.target.value)} disabled={busy}>
              <option value="">{visibleRecipients.length ? "Pilih kontak" : "Kontak tidak ditemukan"}</option>
              {visibleRecipients.map((entry) => <option key={entry.id} value={entry.id}>{entry.name} · {entry.email} · {entry.shared ? "Ditemukan keduanya" : sourceNames[entry.label]}</option>)}
            </select></label>
            {selected && <form key={`${selected.id}:${selected.positiveReply}:${selected.meetingBooked}`} className="flex flex-wrap items-center gap-4" onSubmit={(event) => {
              event.preventDefault();
              const fields = new FormData(event.currentTarget);
              void request(comparisonId, { action: "outcome", comparisonId, deliveryId: selected.id,
                positiveReply: fields.has("positive"), meetingBooked: fields.has("meeting") });
            }}>
              <label className="flex items-center gap-2 text-sm"><input name="positive" type="checkbox" defaultChecked={selected.positiveReply} disabled={busy} /> Balasan positif</label>
              <label className="flex items-center gap-2 text-sm"><input name="meeting" type="checkbox" defaultChecked={selected.meetingBooked} disabled={busy} /> Meeting dijadwalkan</label>
              <button className={secondary} disabled={busy}>Simpan hasil</button>
            </form>}
          </div>
        </details>}
      </>}
    </div>}
  </section>;
}
