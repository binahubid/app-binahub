"use client";

import { useEffect, useState, type FormEvent } from "react";
import { HeartHandshake, RefreshCw } from "lucide-react";
import { WorkGuideHint } from "@/components/work-guide";
import guide from "@/components/work-guide.module.css";
import type { DeliveryBrief, DeliveryOutcomes } from "@/lib/consultant-client";
import { DeliveryAgreementSummary } from "./delivery-agreement-summary";
import { AdminInput } from "./shared";

type HandoffProposal = {
  id: string;
  revision: number;
  additionalValueIdr: number | null;
  delivery?: DeliveryBrief | null;
  outcomes?: DeliveryOutcomes | null;
  items: { code: string; name: string; total: number | null }[];
};

type ConfirmHandoff = {
  commercialOwner?: string;
  deliveryOwner?: string;
  projectTitle: string;
  kickoffDate: string | null;
  confirmation?: {
    proposalId: string;
    items: { code: string; valueIdr: number }[];
    additionalValueIdr: number;
  };
};

type Props = {
  leadId: string;
  defaultTitle: string;
  defaultCommercialOwner: string;
  defaultDeliveryOwner?: string | null;
  defaultKickoffDate?: string | null;
  request: (url: string, init?: RequestInit) => Promise<unknown>;
  submit: (values: ConfirmHandoff) => void;
  saving: boolean;
  buttonClass: string;
};

const maxAmount = 999_999_999_999;
const money = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });
const validAmount = (value: string) => /^\d+$/.test(value) && Number(value) <= maxAmount;
const inputStyle = "min-h-11 w-full rounded-md border border-slate-300 px-3 text-right tabular-nums focus-visible:outline-2 focus-visible:outline-[#0B2C6B]";

export function ClientHandoffForm({
  leadId, defaultTitle, defaultCommercialOwner, defaultDeliveryOwner, defaultKickoffDate, request, submit, saving, buttonClass,
}: Props) {
  const [proposal, setProposal] = useState<HandoffProposal | null>();
  const [loadingError, setLoadingError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [commercialOwner, setCommercialOwner] = useState(defaultCommercialOwner);
  const [deliveryOwner, setDeliveryOwner] = useState(defaultDeliveryOwner || "");
  const [title, setTitle] = useState(defaultTitle);
  const [kickoffDate, setKickoffDate] = useState(defaultKickoffDate || "");
  const [items, setItems] = useState<{ code: string; name: string; amount: string; included: boolean }[]>([]);
  const [additional, setAdditional] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    void request(`/api/admin/client-delivery?leadId=${encodeURIComponent(leadId)}`, { signal: controller.signal, cache: "no-store" })
      .then(value => {
        if (controller.signal.aborted) return;
        const data = value as { proposal: HandoffProposal | null };
        setProposal(data.proposal);
        if (data.proposal) {
          setItems(data.proposal.items.map(item => ({ ...item, amount: String(item.total ?? ""), included: true })));
          setAdditional(String(data.proposal.additionalValueIdr ?? ""));
        }
      })
      .catch(error => {
        if (!controller.signal.aborted) setLoadingError(error instanceof Error ? error.message : "Proposal belum dapat dimuat.");
      });
    return () => controller.abort();
  }, [attempt, leadId, request]);

  const selected = items.filter(item => item.included);
  const priced = selected.length > 0 && selected.every(item => validAmount(item.amount)) && validAmount(additional);
  const total = priced ? selected.reduce((sum, item) => sum + Number(item.amount), Number(additional)) : null;
  const ready = proposal !== undefined && !loadingError && title.trim().length >= 3
    && (proposal ? total !== null && total <= maxAmount : Boolean(commercialOwner && deliveryOwner));

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready || saving) return;
    submit({
      commercialOwner: commercialOwner.trim() || undefined,
      deliveryOwner: deliveryOwner.trim() || undefined,
      projectTitle: title.trim(),
      kickoffDate: kickoffDate || null,
      ...(proposal ? { confirmation: {
        proposalId: proposal.id,
        items: selected.map(item => ({ code: item.code, valueIdr: Number(item.amount) })),
        additionalValueIdr: Number(additional),
      } } : {}),
    });
  }

  const setupFields = <>
    <AdminInput label="Penanggung jawab komersial" type="email" value={commercialOwner} onChange={setCommercialOwner} />
    <AdminInput label="Penanggung jawab pelaksanaan" type="email" value={deliveryOwner} onChange={setDeliveryOwner} />
    <AdminInput label="Nama proyek awal" value={title} onChange={setTitle} />
    <AdminInput label="Target pertemuan awal" type="date" value={kickoffDate} onChange={setKickoffDate} />
  </>;

  return (
    <form className={`space-y-5 ${guide.context}`} onSubmit={handleSubmit}>
      {proposal?.delivery && <DeliveryAgreementSummary brief={proposal.delivery} />}
      {proposal?.outcomes && (
        <section aria-label="Tujuan dan indikator dari konsultan" className="space-y-2 rounded-md border border-slate-200 p-4 text-sm leading-6">
          <h3 className="font-semibold text-slate-950">Tujuan dan indikator dari konsultan</h3>
          <p>{proposal.outcomes.goal} {!proposal.outcomes.goalAgreed && <span className="font-medium text-amber-900">· Konfirmasi saat pertemuan awal</span>}</p>
          <ul className="list-disc space-y-1 pl-5">
            {proposal.outcomes.indicators.map(indicator => (
              <li key={indicator.text}>{indicator.text} {!indicator.agreed && <span className="font-medium text-amber-900">· Konfirmasi saat pertemuan awal</span>}</li>
            ))}
          </ul>
        </section>
      )}
      {loadingError ? (
        <div role="alert" className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          <p>{loadingError}</p>
          <button type="button" className="mt-2 font-semibold underline underline-offset-4"
            onClick={() => { setLoadingError(""); setAttempt(value => value + 1); }}>Muat ulang proposal</button>
        </div>
      ) : proposal === undefined ? (
        <p role="status" className="flex items-center gap-2 text-sm text-slate-600">
          <RefreshCw className="animate-spin motion-reduce:animate-none" size={14} aria-hidden="true" /> Memuat proposal serah terima…
        </p>
      ) : proposal ? (
        <section className="space-y-3" aria-labelledby="handoff-programs-title">
          <div>
            <h3 id="handoff-programs-title" className="font-semibold text-slate-950">Program dan nilai yang disepakati</h3>
            <p className="mt-1 text-sm leading-6 text-slate-600">
              Diisi dari proposal revisi {proposal.revision}. Centang program yang dibeli dan sesuaikan nilainya dengan kesepakatan klien.
            </p>
          </div>
          <WorkGuideHint scope="admin">
            Periksa program dan nilai final sebelum menyimpan serah terima.
          </WorkGuideHint>
          <div className="divide-y divide-slate-200 rounded-md border border-slate-200">
            {items.map(item => (
              <div key={item.code} className="grid gap-2 px-3 py-3 sm:grid-cols-[1fr_11rem] sm:items-center">
                <label className="flex min-h-11 items-center gap-3 text-sm font-medium text-slate-900">
                  <input type="checkbox" checked={item.included} className="h-4 w-4 shrink-0 accent-[#0B2C6B]" disabled={saving}
                    onChange={event => {
                      const included = event.target.checked;
                      setItems(current => current.map(row => row.code === item.code ? { ...row, included } : row));
                    }} />
                  <span><span className="font-semibold text-[#0B2C6B]">{item.code}</span> · {item.name}</span>
                </label>
                <input type="text" inputMode="numeric" maxLength={12} className={inputStyle}
                  aria-label={`Nilai final ${item.code} (Rp)`} placeholder="Nominal (Rp)" value={item.amount} disabled={!item.included || saving}
                  onChange={event => {
                    const amount = event.target.value;
                    setItems(current => current.map(row => row.code === item.code ? { ...row, amount } : row));
                  }} />
              </div>
            ))}
            <label className="grid gap-2 px-3 py-3 text-sm font-medium text-slate-900 sm:grid-cols-[1fr_11rem] sm:items-center">
              Biaya tambahan di luar program (Rp)
              <input type="text" inputMode="numeric" maxLength={12} value={additional} disabled={saving}
                className={inputStyle} onChange={event => setAdditional(event.target.value)} />
            </label>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-[#EAF0F8] px-4 py-3 text-[#0B2C6B]">
            <span className="text-sm font-semibold">Total nilai final</span>
            <output className="text-lg font-bold tabular-nums">{total === null ? "—" : money.format(total)}</output>
          </div>
          {total === null && <p className="text-xs leading-5 text-slate-600">Pilih program dan isi setiap nominal dengan angka dalam rupiah, termasuk 0 untuk biaya yang tidak dikenakan.</p>}
          {total !== null && total > maxAmount && <p role="alert" className="text-sm text-red-800">Total melebihi batas Rp999.999.999.999.</p>}
        </section>
      ) : (
        <p className="text-sm leading-6 text-slate-600">Peluang ini berasal dari pipeline tanpa proposal serah terima konsultan. Isi penanggung jawab untuk melanjutkan ke pelaksanaan.</p>
      )}
      {proposal ? (
        <details className="rounded-md border border-slate-200">
          <summary className="cursor-pointer px-3 py-3 text-sm font-semibold text-[#0B2C6B]">Pengaturan pelaksanaan</summary>
          <p className="px-3 text-xs leading-5 text-slate-600">Jika kolom penanggung jawab kosong, admin yang menyimpan akan tercatat. Jadwal pertemuan awal dapat dilengkapi kemudian.</p>
          <div className="grid gap-4 p-3 md:grid-cols-2">
            {setupFields}
          </div>
        </details>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {setupFields}
        </div>
      )}
      <button type="submit" disabled={saving || !ready} className={buttonClass} data-work-guide-target={proposal && ready ? "" : undefined}>
        {saving ? <RefreshCw size={14} className="animate-spin" aria-hidden="true" /> : <HeartHandshake size={14} aria-hidden="true" />}
        {proposal ? "Konfirmasi & serahkan" : "Buat klien & serahkan"}
      </button>
    </form>
  );
}
