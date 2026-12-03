"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { ArrowUpRight } from "lucide-react";
import { consultantDate, consultantMoney, consultantRequest, type DiscountApproval, type Proposal } from "@/lib/consultant-client";
import { workUrl } from "@/lib/consultant-workflow";
import { PendingSkeleton, useConsultantData } from "./consultant-data";
import s from "./consultant.module.css";

const choices = {
  pending: "Menunggu keputusan",
  approved: "Disetujui",
  rejected: "Ditolak",
} as const;
const endpoint = "/api/admin/consultants/discounts";
type Status = keyof typeof choices;
type Entry = DiscountApproval & {
  proposal: Pick<Proposal, "id" | "revision"> & {
    lead_id: string;
    snapshot: Proposal["snapshot"] & { company: string; consultant: string };
  };
};

export function ConsultantDiscountQueue() {
  const [status, setStatus] = useState<Status>("pending");
  const [page, setPage] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const queue = useConsultantData<{ records: Entry[]; total: number; canDecide: boolean }>(`${endpoint}?status=${status}&page=${page}`);

  async function decide(event: FormEvent<HTMLFormElement>, proposalId: string) {
    event.preventDefault();
    if (busy) return;
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const decision = submitter?.value;
    if (decision !== "approved" && decision !== "rejected") return;
    const note = String(new FormData(event.currentTarget).get("note") ?? "").trim();
    setError("");
    setMessage("");
    if (decision === "rejected" && !note) {
      setError("Tulis alasan penolakan agar konsultan bisa menyiapkan revisi.");
      return;
    }
    setBusy(true);
    try {
      await consultantRequest(endpoint, { proposalId, decision, note });
      setMessage(decision === "approved" ? "Revisi disetujui. Konsultan dapat mengirim proposal." : "Revisi ditolak. Catatan tersedia untuk konsultan.");
      if (queue.data?.records.length === 1 && page > 0) setPage(page - 1);
      queue.reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Keputusan belum tersimpan.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={s.panel}>
      <div className={s.heading}>
        <div><h2>Persetujuan diskon</h2><p>Pengajuan di atas 20% untuk satu revisi Proposal Pelaksanaan.</p></div>
        <label className={s.field}>Status
          <select value={status} disabled={busy} onChange={e => { setStatus(e.target.value as Status); setPage(0); }}>
            {Object.entries(choices).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </label>
      </div>
      {(error || queue.error) && <p className={s.error} role="alert">{error || queue.error}</p>}
      {queue.error && <button type="button" className={s.button} onClick={queue.reload}>Coba lagi</button>}
      {message && <p className={s.success} role="status">{message}</p>}
      {!queue.data && !queue.error && <PendingSkeleton message="Memuat pengajuan diskon…" />}
      {queue.data && !queue.data.records.length && <p className={s.empty}>Belum ada pengajuan dengan status ini.</p>}
      {queue.data && !queue.data.canDecide && status === "pending" && queue.data.records.length > 0 &&
        <p className={s.notice}>Keputusan tersedia untuk akun CEO yang ditetapkan di pengaturan persetujuan.</p>}
      {queue.data?.records.map(({ proposal, ...entry }) => (
        <article key={proposal.id} className={s.details}>
          <div className={s.heading}>
            <div>
              <h3>{proposal.snapshot.company || "Klien individu"} · Revisi {proposal.revision}</h3>
              <p className={s.muted}>{proposal.snapshot.consultant} · {consultantDate(entry.requested_at)}</p>
            </div>
            <Link className={s.button} href={workUrl(proposal.lead_id, { section: "proposal", target: "review", proposalId: proposal.id })}>
              Lihat revisi <ArrowUpRight size={16} aria-hidden="true" />
            </Link>
          </div>
          <ul className={s.list}>
            {proposal.snapshot.programs.map(p => <li key={p.code}>
              <strong>{p.code} · {p.name}</strong>
              {p.total != null && <span> · {consultantMoney(p.total)}</span>}
              {p.baseTotalIdr != null && p.total != null && <span className={s.muted}>
                {" "}dari {consultantMoney(p.baseTotalIdr)} · Diskon {((p.baseTotalIdr - p.total) / p.baseTotalIdr * 100).toLocaleString("id-ID", { maximumFractionDigits: 2 })}%
              </span>}
            </li>)}
          </ul>
          {proposal.snapshot.total != null && <p><strong>Total penawaran</strong> · {consultantMoney(proposal.snapshot.total)}</p>}
          <p className="mt-2 whitespace-pre-line">{entry.reason}</p>
          {entry.decision_note && <p className="mt-2 whitespace-pre-line">{entry.decision_note}</p>}
          {entry.status === "pending" && queue.data?.canDecide && <form className="mt-4 grid gap-3" onSubmit={e => void decide(e, proposal.id)}>
            <label className={s.field}>Catatan keputusan
              <textarea name="note" rows={2} maxLength={2000} placeholder="Wajib diisi jika menolak" />
            </label>
            <div className={s.actions}>
              <button type="submit" value="approved" className={s.primary} disabled={busy}>Setujui revisi</button>
              <button type="submit" value="rejected" className={s.button} disabled={busy}>Tolak pengajuan</button>
            </div>
          </form>}
        </article>
      ))}
      {queue.data && queue.data.total > 20 && <div className={s.actions}>
        <button type="button" className={s.button} disabled={busy || page === 0} onClick={() => setPage(page - 1)}>Sebelumnya</button>
        <button type="button" className={s.button} disabled={busy || (page + 1) * 20 >= queue.data.total} onClick={() => setPage(page + 1)}>Berikutnya</button>
      </div>}
    </section>
  );
}
