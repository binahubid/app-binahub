"use client";

import { useRef, useState } from "react";
import { Download, PenLine } from "lucide-react";
import { ConfirmDialog } from "@/components/ui";
import { consultantDate, consultantMoney, consultantRequest, downloadConsultantFile } from "@/lib/consultant-client";
import { PendingSkeleton, useConsultantData } from "./consultant-data";
import s from "./consultant.module.css";

const endpoint = "/api/admin/consultants/skp";
type QueuedSkp = {
  document_id: string; lead_id: string; revision: number; number: string; client: string;
  total: number; signature_requested_at: string; signed_at: string | null; returned_at: string | null;
};

export function ConsultantSkpQueue() {
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<QueuedSkp | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const lock = useRef(false);
  const queue = useConsultantData<{ canSign: boolean; signer: string; total: number; records: QueuedSkp[] }>(`${endpoint}?page=${page}`);

  async function run(action: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    try { await action(); }
    catch (e) { setError(e instanceof Error ? e.message : "SKP belum dapat diproses."); }
    finally { lock.current = false; setBusy(false); }
  }

  function download(row: QueuedSkp) {
    const params = new URLSearchParams({ format: "pdf", leadId: row.lead_id, documentId: row.document_id, revision: String(row.revision) });
    void run(() => downloadConsultantFile(`${endpoint}?${params}`, "SKP.pdf"));
  }

  async function sign() {
    if (!selected) return;
    await run(async () => {
      await consultantRequest(endpoint, {
        kind: "skp", termIndex: 0, leadId: selected.lead_id, documentId: selected.document_id,
        revision: selected.revision, confirmed: true,
      });
      setSelected(null);
      setMessage("SKP sudah ditandatangani. Konsultan dapat mengirimkannya ke klien.");
      queue.reload();
    });
  }

  return <section className={s.panel}>
    <div className={s.heading}>
      <div>
        <h2>Tanda tangan SKP</h2>
        <p className={s.muted}>Tinjau SKP yang diajukan konsultan sebelum menyetujui isinya atas nama BinaHub.</p>
      </div>
      <button type="button" className={s.button} onClick={queue.reload} disabled={busy}>Perbarui</button>
    </div>
    {(error || queue.error) && <p role="alert" className={s.error}>{error || queue.error}</p>}
    {message && <p role="status" className={s.success}>{message}</p>}
    {!queue.data && !queue.error && <PendingSkeleton message="Memuat SKP…" />}
    {queue.data && !queue.data.records.length && <p className={s.empty}>Belum ada SKP yang diajukan.</p>}
    {queue.data && !queue.data.canSign && queue.data.records.some(row => !row.signed_at) &&
      <p className={s.notice}>Tanda tangan tersedia untuk akun admin yang ditetapkan BinaHub.</p>}
    {queue.data?.records.map(row => <article key={row.document_id} className={s.row}>
      <div>
        <h3>{row.client}</h3>
        <p>{row.number} · {consultantMoney(row.total)}</p>
        <p className={s.muted}>{row.returned_at ? "PDF klien tersimpan" : row.signed_at
          ? `Ditandatangani ${consultantDate(row.signed_at)}` : `Diajukan ${consultantDate(row.signature_requested_at)}`}</p>
      </div>
      <div className={s.actions}>
        <button type="button" className={s.button} disabled={busy} onClick={() => download(row)}>
          <Download size={16} aria-hidden="true" />Unduh SKP
        </button>
        {queue.data?.canSign && !row.signed_at && <button type="button" className={s.primary} disabled={busy} onClick={() => setSelected(row)}>
          <PenLine size={16} aria-hidden="true" />Tanda tangani
        </button>}
      </div>
    </article>)}
    {queue.data && queue.data.total > 20 && <div className={s.actions}>
      <button type="button" className={s.button} disabled={busy || page === 0} onClick={() => setPage(page - 1)}>Sebelumnya</button>
      <button type="button" className={s.button} disabled={busy || (page + 1) * 20 >= queue.data.total} onClick={() => setPage(page + 1)}>Berikutnya</button>
    </div>}
    <ConfirmDialog open={Boolean(selected)} onClose={() => setSelected(null)} onConfirm={sign} loading={busy} variant="info"
      title="Tanda tangani SKP?" confirmLabel="Setujui dan tanda tangani"
      description={selected ? `Anda menyetujui SKP ${selected.number} untuk ${selected.client} senilai ${consultantMoney(selected.total)}. PDF mencantumkan nama ${queue.data?.signer} dan portal mencatat persetujuan atas akun Anda.` : undefined} />
  </section>;
}
