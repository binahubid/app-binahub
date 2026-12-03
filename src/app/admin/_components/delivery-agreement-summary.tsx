import type { DeliveryBrief } from "@/lib/consultant-client";

const formatNames = { online: "Online", offline: "Tatap muka", hybrid: "Hybrid" };
const dateFormat = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

export function DeliveryAgreementSummary({ brief }: { brief: DeliveryBrief }) {
  const start = brief.startDate && dateFormat.format(new Date(brief.startDate));
  const end = brief.endDate && brief.endDate !== brief.startDate && dateFormat.format(new Date(brief.endDate));
  return (
    <section aria-label="Kesepakatan pelaksanaan" className="space-y-3 rounded-md bg-[#EAF0F8] p-4 text-sm leading-6 text-slate-800">
      <h3 className="font-semibold text-[#0B2C6B]">Kesepakatan pelaksanaan</h3>
      <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
        <div>
          <dt className="font-medium">Tanggal pelaksanaan</dt>
          <dd>{[start, end].filter(Boolean).join(" – ") || "Belum dijadwalkan"}</dd>
        </div>
        <div>
          <dt className="font-medium">Format</dt>
          <dd>{formatNames[brief.format]}</dd>
        </div>
        <div className="min-w-0 [overflow-wrap:anywhere]">
          <dt className="font-medium">Lokasi atau platform</dt>
          <dd>{brief.location}</dd>
        </div>
        <div className="min-w-0 [overflow-wrap:anywhere]">
          <dt className="font-medium">PIC klien</dt>
          <dd>{brief.pic}</dd>
        </div>
        <div className="min-w-0 [overflow-wrap:anywhere] sm:col-span-2">
          <dt className="font-medium">Ruang lingkup</dt>
          <dd className="whitespace-pre-line">{brief.scope}</dd>
        </div>
      </dl>
    </section>
  );
}
