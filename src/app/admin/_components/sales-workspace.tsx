"use client";

import { lazy, Suspense, useCallback, useMemo, useRef, useState } from "react";
import { ArrowDownToLine, ArrowRight, Bell, CalendarDays, CheckCircle2, LayoutList, RefreshCw, Search, Send, TrendingUp, UsersRound } from "lucide-react";
import { salesTasks, type SalesTask, type SalesView } from "../_lib/sales-workspace";
import type { AssessmentDetailTab } from "../_lib/assessment-presentation";
import type { DashboardData } from "../_lib/types";
import Link from 'next/link';
import { useSalesPriorities } from '../_lib/use-sales-priorities';
import { AcquisitionControlPanel } from "./acquisition-control-panel";
import { AssessmentPanel } from "./assessment-panel";
import { InquiriesPanel } from "./inquiries-panel";
import { PipelinePanel } from "./pipeline-panel";
import { MeetingsPanel } from "./meetings-panel";
import { SalesFollowUpControl } from "./sales-follow-up-control";
const SpinPanel = lazy(() => import('./spin-panel').then(module => ({ default: module.SpinPanel })));

type Action = (url: string, init?: RequestInit) => Promise<unknown>;
const sections = [
  { label: "Pekerjaan", items: [
    { id: "priorities", label: "Prioritas", icon: LayoutList },
    { id: "followup", label: "Tindak lanjut", icon: Bell },
  ] },
  { label: "Klien", items: [
    { id: "clients", label: "Klien & proposal", icon: UsersRound },
    { id: "pipeline", label: "Peluang", icon: TrendingUp },
    { id: "meetings", label: "Konsultasi", icon: CalendarDays },
  ] },
  { label: "Kampanye", items: [
    { id: "inbound", label: "Inbound", icon: ArrowDownToLine },
    { id: "outbound", label: "Outbound", icon: Send },
  ] },
] as const;
const labels = { inquiry: "Inquiry", assessment: "Diagnosis", proposal: "Proposal", followup: "Tindak lanjut", pipeline: "Peluang" };
const dateLabel = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });

export function SalesWorkspace({
  data, onAction, onRefresh, serverMode = false, refreshToken = 0, initialKind,
}: {
  data?: DashboardData;
  onAction: Action;
  onRefresh: () => Promise<void>;
  serverMode?: boolean;
  refreshToken?: number;
  initialKind?: string;
}) {
  const [view, setView] = useState<SalesView>("priorities");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState(() => initialKind && Object.hasOwn(labels, initialKind) ? initialKind : "all");
  const [limit, setLimit] = useState(12);
  const [clientType, setClientType] = useState<"assessment" | "inquiry" | "discovery">("assessment");
  const [discoverySearch, setDiscoverySearch] = useState("");
  const pendingMeeting = useRef(false);
  const pendingInquiry = useRef(false);
  const pendingPipeline = useRef(false);
  const pendingCampaign = useRef(false);
  const onCampaignDirty = useCallback((dirty: boolean) => { pendingCampaign.current = dirty; }, []);
  const [pipelineId,setPipelineId]=useState<string|null>(null);
  const onPipelineDirty=useCallback((dirty:boolean)=>{pendingPipeline.current=dirty;},[]);
  const onInquiryDirty = useCallback((dirty: boolean) => { pendingInquiry.current = dirty; }, []);
  const onMeetingDirty = useCallback((dirty: boolean) => { pendingMeeting.current = dirty; }, []);
  const mayLeaveMeeting = () => pendingCampaign.current ? window.confirm('Ada pilihan penerima atau isian kampanye yang belum dikirim. Tetap tinggalkan kampanye ini?') : pendingPipeline.current ? window.confirm('Ada perubahan peluang yang belum tersimpan. Tetap tinggalkan peluang ini?') : pendingInquiry.current ? window.confirm('Ada perubahan inquiry yang belum tersimpan. Tetap tinggalkan inquiry ini?') : !pendingMeeting.current || window.confirm("Ada perubahan checklist yang belum tersimpan. Tetap tinggalkan sesi ini?");
  const changeView = (next: SalesView) => { if (next !== view && mayLeaveMeeting()) { setView(next); setFilter("all"); setLimit(12); } };
  const [assessmentId, setAssessmentId] = useState<string | null>(null);
  const [inquiryId, setInquiryId] = useState<string | null>(null);
  const [detailTab, setDetailTab] = useState<AssessmentDetailTab>("summary");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("Semua");
  const [employees, setEmployees] = useState("Semua");
  const [minScore, setMinScore] = useState("0");
  const tasks = useMemo(() => salesTasks(data || {assessments:[],inquiries:[]}), [data]);
  const showTasks = view === "priorities" || view === "followup";
  const priorities=useSalesPriorities({enabled:serverMode && showTasks,search,view:view==='followup'?'followup':'all',kind:view==='followup'?'all':filter,
    refreshToken:JSON.stringify([refreshToken,data?.generatedAt,view])});
  const localVisible = tasks.filter((task) => (view !== "followup" || task.kind === "followup") && (filter === "all" || task.kind === filter)
    && `${task.name} ${task.company} ${task.email} ${task.source}`.toLowerCase().includes(search.toLowerCase()));
  const visible=serverMode?priorities.data?.records||[]:localVisible;
  const records = (data?.assessments||[]).filter((record) => `${record.name} ${record.email} ${record.company}`.toLowerCase().includes(query.toLowerCase())
    && (category === "Semua" || record.category === category) && (employees === "Semua" || record.employees === employees) && record.overallScore >= Number(minScore));
  const open = (task: SalesTask) => {
    if (!mayLeaveMeeting()) return;
    setView(task.view);
    if(task.view==='pipeline')setPipelineId(task.recordId);
    if (task.kind === "inquiry" || task.kind === "followup" && !task.detail) { setClientType("inquiry"); setInquiryId(task.recordId); }
    else if (task.view === "clients") { setClientType("assessment"); setAssessmentId(task.recordId); setDetailTab(task.detail || "summary"); setQuery(""); setCategory("Semua"); setEmployees("Semua"); setMinScore("0"); }
  };
  const counts = serverMode ? priorities.data?.counts : {
    all: tasks.length,
    proposal: tasks.filter(task => task.kind === "proposal").length,
    followup: tasks.filter(task => task.kind === "followup").length,
    won: (data?.pipelineLeads || []).filter(lead => lead.opportunityStage === "won").length,
  };
  const activeSection = sections.flatMap(group => [...group.items]).find(item => item.id === view);
  return <div className="space-y-5">
    <nav aria-label="Workspace Akuisisi dan Penjualan" className="flex gap-2 overflow-x-auto pb-1 sm:grid sm:grid-cols-[0.85fr_1.35fr_0.8fr] sm:gap-3">
      {sections.map(group => <div key={group.label} className="min-w-max shrink-0 rounded-xl border border-slate-200 bg-white px-3 py-3 sm:min-w-0">
        <p className="mb-1.5 px-2 text-xs font-semibold text-slate-600">{group.label}</p>
        <div className="flex flex-wrap gap-1">
          {group.items.map(({ id, label, icon: Icon }) => <button key={id} type="button" aria-current={view === id ? "page" : undefined} onClick={() => changeView(id)}
            className={`inline-flex min-h-10 items-center gap-2 rounded-lg px-2.5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-blue-700 ${view === id ? "bg-[#0B2C6B] text-white" : "text-slate-700 hover:bg-blue-50 hover:text-blue-950"}`}>
            <Icon size={15} aria-hidden="true" />{label}
          </button>)}
        </div>
      </div>)}
    </nav>
    {view === "priorities" && <section aria-label="Ringkasan prioritas penjualan" className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-slate-200 bg-slate-200 sm:grid-cols-4">
      {([
        ["Perlu ditangani", counts?.all, "all"],
        ["Proposal", counts?.proposal, "proposal"],
        ["Tindak lanjut", counts?.followup, "followup"],
        ["Kesepakatan", counts?.won, null],
      ] as const).map(([label, total, kind]) => kind ? (
        <button key={label} type="button" aria-pressed={filter === kind} onClick={() => { setFilter(kind); setLimit(12); }}
          className={`min-w-0 px-4 py-3.5 text-left focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-blue-700 sm:px-5 ${kind === filter ? "bg-blue-50/85" : "bg-white hover:bg-slate-50"}`}>
          <span className="block text-xs font-semibold text-slate-700">{label}</span>
          <span className={`mt-1 block text-2xl font-semibold tabular-nums ${kind === "all" && (total ?? 0) > 0 ? "text-amber-900" : "text-slate-950"}`}>{total ?? "—"}</span>
        </button>) : <Link key={label} href="/admin/pipeline" className="min-w-0 bg-white px-4 py-3.5 hover:bg-slate-50 sm:px-5">
          <span className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-700">{label}<ArrowRight size={13} aria-hidden="true" className="text-slate-400" /></span>
          <span className="mt-1 block text-2xl font-semibold tabular-nums text-slate-950">{total ?? "—"}</span>
        </Link>)}
    </section>}
    <div aria-label={activeSection?.label} className="min-w-0 space-y-5">
    {view === "followup" && <SalesFollowUpControl onAction={onAction} />}
    {showTasks && <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="text-lg font-semibold text-slate-950">{view === "followup" ? "Percakapan yang perlu dilanjutkan" : "Langkah berikutnya"}</h3><p className="mt-1 text-xs leading-5 text-slate-500">{view === "followup" ? "Tinjau konteks sebelum mengirim. Klien yang dijeda atau sudah ditangani tidak ditawarkan pengingat." : "Buka tindakan pada setiap baris untuk melanjutkan pekerjaan."}</p></div><label className="relative w-full sm:w-64"><Search size={15} aria-hidden="true" className="absolute left-3 top-3.5 text-slate-400" /><input aria-label="Cari prioritas penjualan" maxLength={150} type="search" value={search} onChange={(e) => { setSearch(e.target.value); setLimit(12); }} placeholder="Nama, perusahaan, atau sumber" className="h-11 w-full rounded-xl border border-slate-200 pl-9 pr-3 text-base sm:text-sm" /></label>
        {serverMode && <button type="button" onClick={priorities.refresh} title="Perbarui prioritas" aria-label="Perbarui prioritas" className="grid size-11 shrink-0 place-items-center rounded-lg border border-slate-200 text-blue-950 hover:bg-blue-50"><RefreshCw size={16} aria-hidden="true" /></button>}
      </div>
      {view === "priorities" && <div className="mt-4 flex flex-wrap gap-2">{[["all", "Semua"], ["inquiry", "Inquiry"], ["proposal", "Proposal"], ["assessment", "Self Diagnostic"], ["followup", "Tindak lanjut"], ["pipeline", "Peluang"]].map(([id, label]) => <button type="button" key={id} aria-pressed={filter === id} onClick={() => { setFilter(id); setLimit(12); }} className={`min-h-9 rounded-full px-3 text-xs font-semibold ${filter === id ? "bg-blue-50 text-[#0B2C6B]" : "text-slate-500 hover:bg-slate-50"}`}>{label}</button>)}</div>}
      {serverMode&&priorities.loading?<p role="status" className="py-10 text-sm text-slate-600">Memuat prioritas dari seluruh arsip…</p>:serverMode&&priorities.error?<div role="alert" className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"><p>{priorities.error}</p><button type="button" onClick={priorities.refresh} className="mt-3 min-h-11 rounded-lg border border-amber-300 px-3 font-semibold">Coba muat prioritas lagi</button></div>:<>
      <div className="mt-4 divide-y divide-slate-100">
        {(serverMode ? visible : visible.slice(0, limit)).map(task => {
          const tone = task.priority <= 1 ? "bg-amber-50 text-amber-900" : "bg-blue-50 text-blue-950";
          const date = task.at ? new Date(task.at) : null;
          return <article key={task.id} className="grid items-start gap-2 py-3.5 sm:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_auto] sm:items-center sm:gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <h4 className="break-words text-sm font-semibold text-slate-950">{task.name}</h4>
                <span className={`rounded-md px-2 py-0.5 text-xs font-semibold ${tone}`}>{labels[task.kind]}</span>
              </div>
              <p className="mt-1 break-words text-xs text-slate-600">{task.company} · {task.source}</p>
            </div>
            <div className="min-w-0">
              <p className="break-words text-sm font-medium text-slate-800">{task.note}</p>
              {date && Number.isFinite(date.getTime()) && <time dateTime={task.at ?? undefined} className="mt-0.5 block text-xs text-slate-600">{task.kind === "pipeline" ? "Tenggat · " : ""}{dateLabel.format(date)} WIB</time>}
            </div>
            <button type="button" onClick={() => open(task)} className="inline-flex min-h-10 w-fit shrink-0 items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 text-sm font-semibold text-[#0B2C6B] hover:bg-blue-50">
              {task.action}<ArrowRight size={14} aria-hidden="true" />
            </button>
          </article>;
        })}
      </div>
      {!visible.length && <div className="py-12 text-center"><CheckCircle2 size={28} aria-hidden="true" className="mx-auto text-emerald-500" /><p className="mt-3 text-sm font-semibold text-slate-900">{search || filter !== "all" ? "Tidak ada yang cocok dengan pencarian" : "Tidak ada prioritas yang menunggu di daftar ini"}</p><p className="mt-2 text-xs leading-5 text-slate-600">{serverMode?'Gunakan filter lain atau buka Peluang untuk mencari klien tertentu.':'Data ini mengikuti rekaman yang dimuat. Daftar klien dan kampanye tetap dapat dibuka.'}</p></div>}
      {serverMode&&priorities.data?<nav aria-label="Halaman prioritas CRM" className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 text-xs text-slate-600"><p role="status">{priorities.data.total?priorities.page*20+1:0}–{Math.min((priorities.page+1)*20,priorities.data.total)} dari {priorities.data.total} tugas</p><div className="flex items-center gap-3"><button type="button" disabled={priorities.page===0} onClick={()=>priorities.setPage(priorities.page-1)} className="min-h-11 rounded-lg border border-slate-200 px-3 font-semibold disabled:opacity-40">Sebelumnya</button><span>Halaman {priorities.page+1}</span><button type="button" disabled={(priorities.page+1)*20>=priorities.data.total} onClick={()=>priorities.setPage(priorities.page+1)} className="min-h-11 rounded-lg border border-slate-200 px-3 font-semibold disabled:opacity-40">Berikutnya</button></div></nav>:null}
      {!serverMode&&visible.length > limit && <button type="button" onClick={() => setLimit((value) => value + 12)} className="mt-3 min-h-11 w-full rounded-xl border border-slate-200 text-xs font-semibold text-slate-600">Tampilkan berikutnya ({visible.length - limit})</button>}
      </>}
    </section>}
    {(view === "inbound" || view === "outbound") && <AcquisitionControlPanel key={view} initialView={view} embedded onAction={onAction} onUnsavedChange={onCampaignDirty} />}
    {view === "clients" && <>
      <div className="flex flex-wrap gap-2">{(["assessment", "inquiry", "discovery"] as const).map((type) => <button type="button" key={type} aria-pressed={clientType === type} onClick={() => { if (type === clientType || mayLeaveMeeting()) setClientType(type); }} className={`min-h-11 rounded-xl px-4 text-xs font-semibold ${clientType === type ? "bg-[#0B2C6B] text-white" : "bg-white text-slate-600"}`}>{type === "assessment" ? "Self Diagnostic & proposal" : type === "discovery" ? "Discovery organisasi" : "Inquiry masuk"}</button>)}</div>
      {clientType === "discovery" && <Suspense fallback={<p role="status" className="p-6 text-sm text-slate-600">Memuat kebutuhan program…</p>}><SpinPanel initialSearch={discoverySearch} onUnsavedChange={onMeetingDirty} /></Suspense>}
      {clientType === "assessment" ? <AssessmentPanel key={detailTab} serverMode initialDetailTab={detailTab} data={data} records={records} query={query} setQuery={setQuery} category={category} setCategory={setCategory} employeeRange={employees} setEmployeeRange={setEmployees} minScore={minScore} setMinScore={setMinScore} expandedId={assessmentId} setExpandedId={setAssessmentId} onAction={onAction} onRefresh={onRefresh} /> : clientType === "inquiry" ? <InquiriesPanel serverMode onUnsavedChange={onInquiryDirty} key={inquiryId} initialSelectedId={inquiryId} inquiries={data?.inquiries||[]} onAction={onAction} onRefresh={onRefresh} /> : null}
    </>}
    {view === "pipeline" && <PipelinePanel serverMode initialSelectedId={pipelineId} onUnsavedChange={onPipelineDirty} data={data} onAction={onAction} onRefresh={onRefresh} />}
    {view === "meetings" && (data?<MeetingsPanel serverMode refreshToken={refreshToken} onOpenChecklist={booking => { setDiscoverySearch(booking.attendeeEmail); setClientType("discovery"); setView("clients"); }} />:<section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5"><h3 className="text-lg font-semibold">Konsultasi</h3><p className="text-sm text-slate-600">Lihat jadwal dan detail pertemuan pada halaman konsultasi.</p><Link href="/admin/meetings" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#0B2C6B] px-4 text-sm font-semibold text-white">Buka jadwal konsultasi <ArrowRight size={14} aria-hidden="true"/></Link></section>)}
    </div>
  </div>;
}
