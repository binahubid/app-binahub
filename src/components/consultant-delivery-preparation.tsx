"use client";

import { useId, useState, type FormEvent, type KeyboardEvent } from "react";
import { CalendarPlus, Plus } from "lucide-react";
import { useConsultantLocale } from "./consultant-language";
import type { DeliveryOutcomes, DeliveryPreparation, Proposal } from "@/lib/consultant-client";
import s from "./consultant.module.css";
import layout from "./consultant-delivery-preparation.module.css";

const empty: DeliveryPreparation = {
  startDate: null, endDate: null, format: "offline", location: "", pic: "", scope: "",
  proposalId: null, confirmed: false, steps: [],
};
const agreementTabs = { stages: "Tahapan", schedule: "Jadwal", confirmation: "Konfirmasi" } as const;
export type AgreementTab = keyof typeof agreementTabs;
const tabOrder = Object.keys(agreementTabs) as AgreementTab[];

export function DeliveryPreparationForm({ saved, proposal, editable, busy, dirty, activeTab, onTab, onDirty, bookingUrl, onSave }: {
  saved?: DeliveryPreparation | null;
  proposal?: Proposal;
  editable: boolean;
  busy: boolean;
  dirty: boolean;
  activeTab: AgreementTab;
  onTab: (tab: AgreementTab) => void;
  onDirty: (value: boolean) => void;
  bookingUrl?: string;
  onSave: (value: DeliveryPreparation) => void;
}) {
  const { t } = useConsultantLocale();
  const tabsId = useId();
  const initial: DeliveryPreparation = saved ? {
    ...saved, confirmed: Boolean(saved.confirmed && saved.proposalId === proposal?.id),
  } : {
    ...empty,
    location: proposal?.snapshot.location ?? "",
    scope: proposal?.snapshot.scopeNote ?? "",
    format: proposal?.snapshot.venue === "online" ? "online" : proposal?.snapshot.venue === "hybrid" ? "hybrid" : "offline",
  };
  const [value, setValue] = useState(initial);
  const [showValidation, setShowValidation] = useState(false);
  const patch = (change: Partial<DeliveryPreparation>) => setValue(current => ({ ...current, confirmed: false, ...change }));
  const changeStep = (id: string, change: Partial<DeliveryPreparation["steps"][number]>) =>
    setValue(current => ({ ...current, steps: current.steps.map(step => step.id === id ? { ...step, ...change } : step) }));
  const validDates = !value.startDate || !value.endDate || value.startDate <= value.endDate;
  const hasSchedule = Boolean(value.startDate && validDates && value.location.trim());
  const hasClientDetails = Boolean(value.pic.trim() && value.scope.trim());
  const canConfirm = Boolean(proposal && hasSchedule && hasClientDetails);
  const missingStageName = value.steps.findIndex(step => !step.title.trim());

  function focusTab(tab: AgreementTab) {
    onTab(tab);
    document.getElementById(`${tabsId}-tab-${tab}`)?.focus();
  }

  function handleTabKey(event: KeyboardEvent<HTMLDivElement>) {
    const index = tabOrder.indexOf(activeTab);
    const offset = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    const next = offset ? tabOrder[(index + offset + tabOrder.length) % tabOrder.length]
      : event.key === "Home" ? tabOrder[0] : event.key === "End" ? tabOrder[tabOrder.length - 1] : undefined;
    if (!next) return;
    event.preventDefault();
    focusTab(next);
  }

  function submitAgreement(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editable || busy || (value.confirmed && !canConfirm)) return;
    if (missingStageName >= 0 || !validDates) {
      setShowValidation(true);
      focusTab(missingStageName >= 0 ? "stages" : "schedule");
      return;
    }
    onSave({ ...value, endDate: value.endDate || value.startDate, proposalId: proposal?.id ?? null });
  }

  function tabPanel(tab: AgreementTab) {
    return {
      role: "tabpanel",
      id: `${tabsId}-panel-${tab}`,
      "aria-labelledby": `${tabsId}-tab-${tab}`,
      hidden: activeTab !== tab,
      tabIndex: 0,
    } as const;
  }
  const openMeetingLink = (input: string) => {
    try {
      const url = new URL(input.trim());
      return url.protocol === "https:" && !url.username && !url.password ? url.href : null;
    } catch {
      return null;
    }
  };

  return (
    <form className={s.form} noValidate onChange={() => onDirty(true)} onSubmit={submitAgreement}>
      <div className={layout.tabs} role="tablist" aria-label={t("Bagian kesepakatan")} onKeyDown={handleTabKey}>
        {tabOrder.map(tab => <button key={tab} type="button" role="tab" id={`${tabsId}-tab-${tab}`}
          aria-controls={`${tabsId}-panel-${tab}`} aria-selected={activeTab === tab}
          tabIndex={activeTab === tab ? 0 : -1} onClick={() => onTab(tab)}>
          {t(agreementTabs[tab])}
        </button>)}
      </div>
      <div {...tabPanel("stages")}>
        <fieldset className="space-y-3" disabled={!editable || busy}>
          <p className={s.muted}>{t("Beri nama setiap tahap sesuai kebutuhan. Pertemuan tambahan dapat dicatat sebagai online atau offline.")}</p>
          {showValidation && missingStageName >= 0 && <p className={s.error} role="alert">{t("Isi nama tahap {0} sebelum menyimpan.", [missingStageName + 1])}</p>}
          {value.steps.map((step, index) => {
            const meetingLink = step.mode === "online" ? openMeetingLink(step.place) : null;
            return (
            <div key={step.id} className="space-y-3 rounded-lg border border-slate-200 p-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className={s.field}>{t("Nama tahap")} {index + 1}
                  <input required maxLength={120} aria-invalid={showValidation && index === missingStageName}
                    value={step.title} placeholder={t("Contoh: Klarifikasi ruang lingkup")}
                    onChange={event => changeStep(step.id, { title: event.target.value })} />
                </label>
                <label className={s.field}>{t("Jenis tahap")}
                  <select value={step.mode} onChange={event => changeStep(step.id, { mode: event.target.value as typeof step.mode })}>
                    <option value="custom">{t("Tahap lain")}</option>
                    <option value="online">{t("Pertemuan online")}</option>
                    <option value="offline">{t("Pertemuan offline")}</option>
                  </select>
                </label>
                <label className={s.field}>{t("Jadwal tahap (WIB)")}
                  <input type="datetime-local" value={step.date?.slice(0, 16) || ""}
                    onChange={event => changeStep(step.id, { date: event.target.value ? event.target.value + ":00+07:00" : null })} />
                </label>
                <label className={s.field}>{t("Lokasi atau tautan pertemuan")}
                  <input value={step.place} maxLength={350} onChange={event => changeStep(step.id, { place: event.target.value })} />
                </label>
              </div>
              <label className={s.field}>{t("Hasil atau catatan tahap")}
                <textarea value={step.note ?? ""} rows={2} maxLength={1000} onChange={event => changeStep(step.id, { note: event.target.value })} />
              </label>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="flex min-h-10 items-center gap-2 text-sm">
                  <input type="checkbox" checked={step.done} onChange={event => changeStep(step.id, { done: event.target.checked })} /> {t("Tahap selesai")}
                </label>
                <div className="flex flex-wrap gap-2">
                  {meetingLink && <a className={s.button} href={meetingLink} target="_blank" rel="noopener noreferrer">{t("Buka tautan pertemuan")}</a>}
                  {editable && <button type="button" className={s.button} onClick={() => {
                    onDirty(true);
                    setValue(current => ({ ...current, steps: current.steps.filter(item => item.id !== step.id) }));
                  }}>{t("Hapus tahap")}</button>}
                </div>
              </div>
            </div>
            );
          })}
          {editable && <div className="flex flex-wrap gap-2">
            {value.steps.length < 20 && <button type="button" className={s.button} onClick={() => {
              onDirty(true);
              const id = crypto.randomUUID();
              setValue(current => ({
                ...current, steps: [...current.steps, { id, title: "", mode: "custom", date: null, place: "", done: false }],
              }));
            }}><Plus size={16} aria-hidden="true" />{t("Tambah tahap atau pertemuan")}</button>}
            {bookingUrl && <a className={s.button} href={bookingUrl} target="_blank" rel="noopener noreferrer">
              <CalendarPlus size={16} aria-hidden="true" />{t("Jadwalkan di Cal.com")}
            </a>}
          </div>}
        </fieldset>
      </div>
      <div {...tabPanel("schedule")}>
        <fieldset className="space-y-3" disabled={!editable || busy}>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className={s.field}>{t("Tanggal mulai pelaksanaan")}
              <input type="date" value={value.startDate || ""} onChange={event => patch({ startDate: event.target.value || null })} />
            </label>
            <label className={s.field}>{t("Tanggal akhir pelaksanaan")}
              <input type="date" min={value.startDate || undefined} value={value.endDate || ""} aria-invalid={!validDates || undefined}
                onChange={event => patch({ endDate: event.target.value || null })} />
            </label>
            <label className={s.field}>{t("Format pelaksanaan")}
              <select value={value.format} onChange={event => patch({ format: event.target.value as DeliveryPreparation["format"] })}>
                <option value="offline">Offline</option><option value="online">Online</option><option value="hybrid">Hybrid</option>
              </select>
            </label>
            <label className={s.field}>{t("Lokasi atau platform pelaksanaan")}
              <input value={value.location} maxLength={300} onChange={event => patch({ location: event.target.value })} />
            </label>
          </div>
          {!validDates ? <p className={s.error} role="alert">{t("Tanggal akhir harus sama dengan atau setelah tanggal mulai.")}</p>
            : <p className={s.muted}>{t("Untuk pelaksanaan satu hari, cukup isi tanggal mulai.")}</p>}
        </fieldset>
      </div>
      <div {...tabPanel("confirmation")}>
        <fieldset className="space-y-3" disabled={!editable || busy}>
          <p className={s.muted}>{proposal
            ? t("Konfirmasi jadwal dan detail berdasarkan proposal terkirim revisi {0}.", [proposal.revision])
            : t("Kirim Proposal Pelaksanaan untuk mengonfirmasi kesepakatan.")}</p>
          <label className={s.field}>{t("PIC klien")}
            <input value={value.pic} maxLength={200} onChange={event => patch({ pic: event.target.value })} />
          </label>
          <label className={s.field}>{t("Ruang lingkup yang disepakati")}
            <textarea value={value.scope} maxLength={2000} rows={3} onChange={event => patch({ scope: event.target.value })} />
          </label>
          <div className={layout.confirmation}>
            <label className="flex min-h-10 items-start gap-2 text-sm">
              <input type="checkbox" className="mt-1" disabled={!canConfirm} checked={value.confirmed}
                onChange={event => patch({ confirmed: event.target.checked })} />
              {t("Klien sudah menyetujui program, ruang lingkup, PIC, dan tanggal pelaksanaan.")}
            </label>
            {editable && !hasSchedule && <button type="button" className={s.button} onClick={() => focusTab("schedule")}>
              {t("Lengkapi jadwal")}
            </button>}
            {editable && hasSchedule && !hasClientDetails && <p className={s.muted}>{t("Isi PIC dan ruang lingkup untuk mengonfirmasi.")}</p>}
          </div>
        </fieldset>
      </div>
      {editable && <div className="flex flex-wrap gap-2">
        <button type="submit" className={s.primary} disabled={busy}>
          {t("Simpan kesepakatan")}
        </button>
        {dirty && <button type="button" className={s.button} disabled={busy}
          onClick={() => { setValue(initial); setShowValidation(false); onDirty(false); }}>{t("Batalkan perubahan")}</button>}
      </div>}
    </form>
  );
}

export function DeliveryOutcomesFields({ draft }: { draft?: DeliveryOutcomes }) {
  const { t } = useConsultantLocale();
  const [ids, setIds] = useState(() => (draft?.indicators.length ? draft.indicators.map((_, index) => index) : [0]));
  const [nextId, setNextId] = useState(ids.length);
  return (
    <fieldset className="space-y-3 border-t border-slate-200 pt-4">
      <legend className="font-semibold">{t("Tujuan dan indikator untuk proyek")}</legend>
      <p className={s.muted}>{t("Draf memakai jawaban SPIN dan checklist yang tersedia. Centang hanya yang sudah disepakati dengan klien.")}</p>
      <label className={s.field}>{t("Tujuan pelaksanaan")}
        <textarea name="deliveryGoal" required maxLength={1000} rows={3} defaultValue={draft?.goal || ""} />
      </label>
      <label className="flex min-h-10 items-center gap-2 text-sm">
        <input name="goalAgreed" type="checkbox" defaultChecked={draft?.goalAgreed} />{t("Tujuan disepakati klien")}
      </label>
      {ids.map((id, index) => (
        <div key={id} className="space-y-1">
          <label className={s.field}>{t("Indikator keberhasilan")} {index + 1}
            <textarea name="deliveryIndicator" data-item={id} required maxLength={500} rows={2} defaultValue={draft?.indicators[id]?.text || ""} />
          </label>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="flex min-h-10 items-center gap-2 text-sm">
              <input type="checkbox" name="agreedIndicator" value={id} defaultChecked={draft?.indicators[id]?.agreed} />{t("Indikator disepakati klien")}
            </label>
            {ids.length > 1 && <button type="button" className={s.button} onClick={() => setIds(current => current.filter(item => item !== id))}>{t("Hapus indikator")}</button>}
          </div>
        </div>
      ))}
      {ids.length < 10 && <button type="button" className={s.button} onClick={() => {
        setIds(current => [...current, nextId]);
        setNextId(current => current + 1);
      }}><Plus size={16} aria-hidden="true" />{t("Tambah indikator")}</button>}
      <p className={s.muted}>{t("Isian yang belum disepakati akan ditandai untuk pertemuan awal.")}</p>
    </fieldset>
  );
}
