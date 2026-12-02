"use client";

import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  UserRoundX,
} from "lucide-react";
import { colors } from "../_lib/constants";
import type { DashboardData } from "../_lib/types";
import { MetricBar, Panel } from "./shared";
import { SalesFunnel } from "./sales-funnel";
import { isFunnelTestLead } from "../_lib/sales-funnel";

const ACTIVE_PIPELINE_STAGES = new Set(["identified", "qualified", "consultation", "proposal", "negotiation"]);

function compactRupiah(value: number) {
  return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", notation: "compact", maximumFractionDigits: 1 }).format(value);
}

function OverviewMetric({ label, value, note, href }: { label: string; value: string | number; note: string; href: string }) {
  return <Link href={href} className="group flex min-h-28 min-w-0 flex-col bg-white p-4 hover:bg-blue-50/45 focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-blue-800 sm:p-5">
    <span className="flex justify-between gap-2 text-xs font-semibold text-slate-600">{label}<ArrowRight size={14} aria-hidden="true" className="shrink-0 text-slate-400 group-hover:text-blue-900" /></span>
    <span className="mt-2 break-words text-2xl font-semibold tracking-tight text-slate-950 tabular-nums">{value}</span>
    <span className="mt-1 text-xs leading-5 text-slate-600">{note}</span>
  </Link>;
}

export function Overview({ data }: { data: DashboardData }) {
  const now = new Date(data.generatedAt);
  const monthKey = new Intl.DateTimeFormat("id-ID", { month: "numeric", year: "numeric", timeZone: "Asia/Jakarta" });
  const sevenDaysAgo = now.getTime() - 7 * 86_400_000;
  const operationalLeads = (data.pipelineLeads || []).filter((lead) => !isFunnelTestLead(lead));
  const activeLeads = operationalLeads.filter((lead) => ACTIVE_PIPELINE_STAGES.has(lead.opportunityStage));
  const pipelineValue = activeLeads.reduce((sum, lead) => sum + (lead.opportunityValue || 0), 0);
  const wonThisMonth = operationalLeads.filter((lead) => {
    if (lead.opportunityStage !== "won" || !lead.wonAt) return false;
    const wonAt = new Date(lead.wonAt);
    return Number.isFinite(wonAt.getTime()) && monthKey.format(wonAt) === monthKey.format(now);
  });
  const newInquiries = (data.inquiries || []).filter((item) => item.createdAt && new Date(item.createdAt).getTime() >= sevenDaysAgo).length;
  const pendingProposals = (data.assessments || []).filter((item) => item.proposalGateStatus === "pending_approval").length;

  const coverage = data.salesFunnelCoverage;
  const pipelineUnavailable = coverage?.loadError || coverage?.stageDataAvailable === false || !data.pipelineLeads;
  const coverageNote = coverage?.total != null && coverage.total > coverage.loaded
    ? `Data pipeline tersedia untuk ${coverage.loaded} dari ${coverage.total} peluang.`
    : "";

  const priorities = [
    { label: "Tindakan pipeline melewati tenggat", count: data.summary.overdueNextActions || 0, detail: "Selesaikan atau jadwalkan ulang tindakan berikutnya.", href: "/admin/acquisition?jenis=pipeline", icon: CalendarClock, tone: "rose" },
    { label: "Peluang belum memiliki penanggung jawab", count: data.summary.unassignedOpportunities || 0, detail: "Tetapkan PIC agar peluang tidak berhenti.", href: "/admin/pipeline", icon: UserRoundX, tone: "amber" },
    { label: "Proposal menunggu keputusan", count: pendingProposals, detail: "Tinjau isi dan risiko sebelum proposal dikirim.", href: "/admin/acquisition?jenis=proposal", icon: ClipboardCheck, tone: "amber" },
    { label: "Klien memerlukan perhatian", count: data.summary.atRiskClients || 0, detail: "Periksa kesehatan akun dan tindakan pemulihan.", href: "/admin/clients", icon: AlertTriangle, tone: "rose" },
    { label: "Milestone melewati tenggat", count: data.summary.overdueMilestones || 0, detail: "Konfirmasi hambatan dan pemilik penyelesaian.", href: "/admin/clients", icon: Activity, tone: "amber" },
  ].filter((item) => item.count > 0);

  return <div className="space-y-6">
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.38fr)_minmax(0,1fr)]">
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white" aria-labelledby="today-priority-title">
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 px-5 py-5 sm:px-6">
          <div><h2 id="today-priority-title" className="text-xl font-semibold tracking-tight text-slate-950">Perlu perhatian</h2><p className="mt-1 text-sm text-slate-600">Pekerjaan terlambat, tertahan, atau menunggu keputusan.</p></div>
          <Link href="/admin/acquisition" className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-[#0B2C6B] px-3 text-sm font-semibold text-white hover:bg-blue-950">Buka workspace <ArrowRight size={15} aria-hidden="true" /></Link>
        </header>
        {priorities.length ? <ul className="divide-y divide-slate-100 px-5 sm:px-6">{priorities.map((item) => {
          const Icon = item.icon;
          const iconTone = item.tone === "rose" ? "bg-rose-50 text-rose-800" : "bg-amber-50 text-amber-900";
          return <li key={item.label}><Link href={item.href} className="group flex min-h-16 items-center gap-3 py-3 sm:gap-4">
            <span className={`grid size-9 shrink-0 place-items-center rounded-lg ${iconTone}`}><Icon size={17} aria-hidden="true" /></span>
            <span className="min-w-0 flex-1"><span className="block text-sm font-semibold text-slate-900">{item.label}</span><span className="mt-0.5 block text-xs leading-5 text-slate-600">{item.detail}</span></span>
            <span className={`rounded-md px-2 py-1 text-xs font-semibold tabular-nums ${iconTone}`}>{item.count}</span>
            <ArrowRight size={15} className="shrink-0 text-slate-400 group-hover:text-blue-900" aria-hidden="true" />
          </Link></li>;
        })}</ul> : <div className="flex items-center gap-3 px-5 py-7 sm:px-6"><CheckCircle2 size={22} aria-hidden="true" className="shrink-0 text-emerald-700" /><p className="text-sm font-medium text-slate-700">Tidak ada prioritas mendesak pada data saat ini.</p></div>}
      </section>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white" aria-labelledby="business-summary-title">
        <header className="border-b border-slate-100 px-5 py-5"><h2 id="business-summary-title" className="text-lg font-semibold text-slate-950">Ringkasan penjualan</h2><p className="mt-1 text-xs text-slate-600">Diperbarui {now.toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" })} WIB</p></header>
        <div className="grid grid-cols-2 gap-px bg-slate-200">
          <OverviewMetric label="Nilai peluang aktif" value={pipelineUnavailable ? "—" : compactRupiah(pipelineValue)} note={pipelineUnavailable ? "Data pipeline belum tersedia" : `${activeLeads.length} peluang berjalan`} href="/admin/pipeline" />
          <OverviewMetric label="Deal bulan ini" value={pipelineUnavailable ? "—" : wonThisMonth.length} note={pipelineUnavailable ? "Data pipeline belum tersedia" : compactRupiah(wonThisMonth.reduce((sum, lead) => sum + (lead.opportunityValue || 0), 0))} href="/admin/pipeline" />
          <OverviewMetric label="Inquiry baru" value={newInquiries} note="Tercatat dalam 7 hari terakhir" href="/admin/inquiries" />
          <OverviewMetric label="Klien aktif" value={data.summary.activeClients || 0} note={`${data.summary.openDeliveryProjects || 0} proyek berjalan`} href="/admin/clients" />
        </div>
        {coverageNote && <p role="status" className="border-t border-amber-100 bg-amber-50 px-5 py-3 text-xs text-amber-950">{coverageNote}</p>}
      </section>
    </div>

    <SalesFunnel data={data} />

    <details className="rounded-xl border border-slate-200 bg-white" aria-labelledby="diagnostic-insight-title">
      <summary id="diagnostic-insight-title" className="min-h-12 cursor-pointer px-5 py-4 text-sm font-semibold text-slate-700">Analitik diagnosis</summary>
      <div className="border-t border-slate-100 p-4 sm:p-5">
      <div className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
        <Panel title="Skor rata-rata per kompetensi" action={`${data.summary.totalAssessments} Self Diagnostic`}><div className="grid gap-3">{data.dimensionStats.map((item) => <MetricBar key={item.dimension} label={item.dimension} value={item.average} />)}</div></Panel>
        <Panel title="Kategori Self Diagnostic" action={data.summary.mostCommonCategory}><div className="space-y-2">{data.categoryBreakdown.map((item, index) => <div key={item.category} className="flex items-center justify-between gap-4 rounded-xl border border-slate-100 bg-slate-50/60 px-4 py-2.5"><div className="flex items-center gap-2.5"><span className="h-2 w-2 rounded-full" style={{ backgroundColor: colors[index % colors.length] }} /><span className="text-xs font-semibold text-slate-800">{item.category}</span></div><span className="text-xs font-bold text-[#0B2C6B]">{item.count}</span></div>)}</div></Panel>
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Panel title="Skor berdasarkan ukuran perusahaan" action="Segmentasi perusahaan"><div className="space-y-3">{data.employeeStats.map((item) => <MetricBar key={item.range} label={`${item.range} (${item.count})`} value={item.avgOverall} />)}</div></Panel>
        <Panel title="Layanan yang sering direkomendasikan" action="Tren kebutuhan"><div className="space-y-2">{data.topRecommendations.slice(0, 8).map((item) => <div key={item.service} className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/60 px-4 py-2.5"><span className="text-xs font-semibold text-slate-700">{item.service}</span><span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-[#664408]">{item.count}x</span></div>)}</div></Panel>
      </div>
      </div>
    </details>
  </div>;
}
