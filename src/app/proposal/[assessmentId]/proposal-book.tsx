"use client";

import Image from "next/image";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowDownToLine, ArrowLeft, ArrowRight } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import styles from "./proposal-book.module.css";
import { clientProposalCopy } from "@/lib/proposal-copy";

export type ProposalView = {
  company: string;
  contactName: string;
  challenge: string;
  issuedAt: string;
  locale: "id" | "en";
  indicativeRates?: { code: string; name: string; duration: string; pricing: { dailyRateIdr: number; includedParticipants: number; additionalParticipantRateIdr: number } | null }[];
  proposal: {
    documentKind?: "preliminary" | "commercial";
    proposalType?: "standard" | "custom";
    opening?: string;
    proposedProgram?: string;
    scope?: string[];
    deliverables?: string[];
    timeline?: string;
    investmentNote?: string;
    nextStep?: string;
    learningObjectives?: string[];
    selectedSolutions?: Array<{
      code: string;
      name: string;
      nameEn?: string;
      focus: string;
      focusEn?: string;
      benefits?: string[];
      estimateIdr?: number | null;
      estimateDays?: number;
    }>;
    consultationUrl?: string;
    commercialSnapshot?: {
      items: Array<{ name: string; quantity: number; pricingUnit: string }>;
      totalBeforeTax?: number;
      currency?: string;
      validityDays?: number;
    };
  };
};

const copy = {
  id: {
    confidential: "Disiapkan khusus untuk penerima",
    preliminary: "Proposal Indikatif",
    proposal: "Proposal Solusi",
    preparedFor: "Disusun untuk",
    issued: "Diterbitkan",
    context: "Konteks dan kebutuhan",
    summary: "Ringkasan rekomendasi",
    objectives: "Tujuan pengembangan",
    solutions: "Solusi yang direkomendasikan",
    delivery: "Rancangan pelaksanaan",
    deliveryBody: "Pengalaman belajar dapat memadukan fasilitasi, praktik, refleksi, diskusi terstruktur, dan penerapan dalam pekerjaan sehari-hari. Rincian akhir diselaraskan bersama organisasi Anda.",
    scope: "Cakupan awal",
    standardScope: "Cakupan program",
    outputs: "Output yang disediakan",
    schedule: "Perkiraan waktu",
    investment: "Investasi",
    programEstimate: "Estimasi investasi",
    estimateBasis: (days: number) => `${days} hari · hingga 30 peserta`,
    discussProgram: "Diskusikan program ini",
    discussWithBinaHub: "Diskusikan dengan BinaHub",
    estimate: "Estimasi awal",
    commercial: "Total sebelum pajak",
    note: "Nilai dan ruang lingkup akhir akan dikonfirmasi setelah jumlah peserta, format, durasi, serta kebutuhan pelaksanaan disepakati.",
    standardNote: "Investasi mencakup jumlah hari pelaksanaan yang tercantum dalam proposal. Pajak serta perubahan jumlah peserta, lokasi, durasi, atau cakupan akan dikonfirmasi bersama.",
    validity: "Berlaku",
    days: "hari sejak diterbitkan",
    next: "Langkah berikutnya",
    nextBody: "Kami siap membahas kebutuhan yang paling relevan dan menyelaraskan rancangan ini bersama Anda. Balas email yang mengantar proposal ini untuk memulai percakapan.",
    about: "BinaHub membantu organisasi mengembangkan kapabilitas manusia, menjalankan transformasi, dan menghasilkan dampak berkelanjutan.",
    download: "Unduh PDF",
    previous: "Halaman sebelumnya",
    following: "Halaman berikutnya",
    keyboard: "Geser halaman atau gunakan tombol panah",
    pages: ["Sampul", "Konteks", "Solusi", "Pelaksanaan", "Investasi", "Langkah berikutnya"],
  },
  en: {
    confidential: "Prepared exclusively for the recipient",
    preliminary: "Preliminary Proposal",
    proposal: "Solution Proposal",
    preparedFor: "Prepared for",
    issued: "Issued",
    context: "Context and need",
    summary: "Recommendation summary",
    objectives: "Development objectives",
    solutions: "Recommended solutions",
    delivery: "Delivery approach",
    deliveryBody: "The learning experience may combine facilitation, practice, reflection, structured discussion, and workplace application. Final details will be aligned with your organization.",
    scope: "Indicative scope",
    standardScope: "Program scope",
    outputs: "Expected outputs",
    schedule: "Indicative timeline",
    investment: "Investment",
    programEstimate: "Estimated investment",
    estimateBasis: (days: number) => `${days} ${days === 1 ? "day" : "days"} · up to 30 participants`,
    discussProgram: "Discuss this program",
    discussWithBinaHub: "Discuss with BinaHub",
    estimate: "Initial estimate",
    commercial: "Total before tax",
    note: "Final scope and investment will be confirmed after participant count, format, duration, and delivery requirements are agreed.",
    standardNote: "The investment covers the delivery days stated in this proposal. Taxes and changes to participant count, location, duration, or scope will be confirmed together.",
    validity: "Valid for",
    days: "days from issue",
    next: "Next steps",
    nextBody: "We are ready to discuss the priorities that matter most and align this approach with you. Reply to the email that brought you here to begin the conversation.",
    about: "BinaHub helps organizations build people capability, navigate transformation, and deliver sustainable impact.",
    download: "Download PDF",
    previous: "Previous page",
    following: "Next page",
    keyboard: "Swipe pages or use the arrow keys",
    pages: ["Cover", "Context", "Solutions", "Delivery", "Investment", "Next steps"],
  },
} as const;

function Folio({ label, number, total }: { label: string; number: number; total: number }) {
  return <div className="mt-auto flex items-center justify-between border-t border-[#accdc0] pt-4 text-xs font-medium text-[#3b625c]">
    <span>BinaHub · {label}</span><span>{number} / {total}</span>
  </div>;
}

function ProposalBrand({ className = "" }: { className?: string }) {
  return <Image src="/brand/binahub-wordmark-tagline.png" alt="BinaHub" width={158} height={53}
    className={"h-auto w-[138px] sm:w-[158px] " + className} />;
}

function PageHeading({ title }: { title: string }) {
  return <div className="@container min-w-0">
    <h2 className="text-balance text-[clamp(1.25rem,10cqi,2.5rem)] font-bold leading-[1.08] tracking-[-0.04em] text-[#153c39] [overflow-wrap:anywhere]">{title}</h2>
  </div>;
}

function BulletList({ items }: { items: string[] }) {
  return <ul className="list-outside list-disc space-y-2 pl-5">
    {items.filter(Boolean).map((item, index) => (
      <li key={index} className="text-sm leading-6 text-[#334357] marker:text-[#32655a]">
        {item}
      </li>
    ))}
  </ul>;
}

export function ProposalBook({ view, downloadUrl }: { view: ProposalView; downloadUrl: string }) {
  const [page, setPage] = useState(0);
  const [direction, setDirection] = useState(1);
  const reducedMotion = useReducedMotion();
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const t = copy[view.locale];
  const proposal = clientProposalCopy(view.proposal);
  const discussion = proposal.consultationUrl;
  const indicative = proposal.documentKind === "preliminary";
  const rates = indicative ? view.indicativeRates ?? [] : [];
  const hasRates = rates.length > 0;
  const priceTitle = view.locale === "en" ? "Indicative rates" : "Rincian Harga Indikatif";
  const pages = t.pages.flatMap((label, index) => index === 4 ? (hasRates ? [priceTitle] : []) : [label]);
  const title = indicative ? t.preliminary : t.proposal;
  const currency = (amount: number) => new Intl.NumberFormat(view.locale === "en" ? "en-US" : "id-ID", {
    style: "currency", currency: "IDR", maximumFractionDigits: 0,
  }).format(amount);
  const date = new Date(view.issuedAt).toLocaleDateString(view.locale === "en" ? "en-US" : "id-ID", { day: "numeric", month: "long", year: "numeric" });
  const solutions = proposal.selectedSolutions || [];

  const lastPage = pages.length - 1;

  const changePage = useCallback((next: number) => {
    if (next < 0 || next > lastPage || next === page) return;
    setDirection(next > page ? 1 : -1);
    setPage(next);
  }, [page, lastPage]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
      if (event.key === "ArrowRight") { event.preventDefault(); changePage(page + 1); }
      if (event.key === "ArrowLeft") { event.preventDefault(); changePage(page - 1); }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [changePage, page]);

  const content = [
    <div key="cover" className={styles.cover}>
      <div className="flex items-start justify-between gap-4"><ProposalBrand /><span className="pt-1 text-right text-xs font-semibold text-[#305f56]">{date}</span></div>
      <div>
        <h1 className="max-w-[8ch] text-[clamp(2.65rem,8vw,5.25rem)] font-bold leading-[1.02] tracking-[-0.055em]">{title}</h1>
        <p className="mt-5 max-w-[20rem] text-sm font-medium leading-6 text-[#315a62] sm:text-base">{proposal.proposedProgram || "BinaHub Signature Solutions"}</p>
      </div>
      <div className={styles.coverIdentity}><p className="text-xs font-semibold text-[#315a62]">{t.preparedFor}</p><p className="mt-2 break-words text-base font-bold">{view.company}</p></div>
    </div>,
    <div key="context" className="flex min-h-full flex-col">
      <div className="mb-8 grid gap-6 border-t border-[#accdc0] pt-6 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <PageHeading title={t.summary} />
        <div>
          <p className="text-base font-semibold leading-relaxed text-[#153c39]">{proposal.opening || t.about}</p>
          {view.challenge && <section className="mt-6 bg-[#ddeee3] p-5"><h3 className="text-sm font-bold text-[#305f56]">{t.context}</h3><p className="mt-2 text-sm leading-6 text-[#334357]">{view.challenge}</p></section>}
        </div>
      </div>
      <Folio label={pages[1]} number={2} total={pages.length} />
    </div>,
    <div key="solutions" className="flex min-h-full flex-col">
      <div className="mb-6 grid gap-6 border-t border-[#accdc0] pt-6 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <PageHeading title={t.solutions} />
      {solutions.length > 0 ? <div className="space-y-3">
        {solutions.map((solution, index) => (
          <section key={`${solution.code}-${index}`} className="border-t border-[#8CADA1] bg-[#F9FCF8] p-4 sm:p-5">
            <div className="flex items-baseline gap-4">
              {solution.code && <span className="shrink-0 text-sm font-semibold text-[#32655A]">{solution.code}</span>}
              <h3 className="text-xl font-bold text-[#153C39]">{view.locale === "en" ? solution.nameEn || solution.name : solution.name}</h3>
            </div>
            <p className="mt-2 text-sm leading-6 text-[#556477]">{view.locale === "en" ? solution.focusEn || solution.focus : solution.focus}</p>
            {solution.benefits?.length ? <div className="mt-4"><BulletList items={solution.benefits} /></div> : null}
            {discussion && <a href={discussion} className="mt-3 inline-flex min-h-11 items-center gap-2 font-semibold text-[#173560]" referrerPolicy="no-referrer">
              {t.discussProgram}<ArrowRight size={16} aria-hidden="true" />
            </a>}
          </section>
        ))}
      </div> : <p className="text-sm leading-7 text-[#556477]">{proposal.proposedProgram}</p>}
      </div>
      {proposal.learningObjectives?.length ? <div className="mb-8 border-t border-[#accdc0] pt-4">
        <h3 className="mb-3 text-sm font-bold text-[#305f56]">{t.objectives}</h3>
        <BulletList items={proposal.learningObjectives} />
      </div> : null}
      <Folio label={pages[2]} number={3} total={pages.length} />
    </div>,
    <div key="delivery" className="flex min-h-full flex-col">
      <div className="mb-6 grid gap-6 border-t border-[#accdc0] pt-6 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <PageHeading title={t.delivery} />
        <p className="text-base font-semibold leading-relaxed text-[#153c39]">{t.deliveryBody}</p>
      </div>
      <div className="mb-6 grid gap-4 sm:grid-cols-2">
        <section className="border-t border-[#8cada1] bg-[#f9fcf8] p-4"><h3 className="mb-3 text-sm font-bold text-[#153c39]">{t.scope}</h3><BulletList items={proposal.scope || []} /></section>
        {proposal.deliverables?.length ? <section className="border-t border-[#8cada1] bg-[#f9fcf8] p-4"><h3 className="mb-3 text-sm font-bold text-[#153c39]">{t.outputs}</h3><BulletList items={proposal.deliverables} /></section> : null}
      </div>
      {proposal.timeline && <p className="mb-6 border-t border-[#accdc0] pt-4 text-sm text-[#334357]"><strong className="mr-3 text-[#153c39]">{t.schedule}</strong>{proposal.timeline}</p>}
      <Folio label={pages[3]} number={4} total={pages.length} />
    </div>,
    ...(hasRates ? [<div key="rates" className="flex min-h-full flex-col">
      <div className="mb-6 grid gap-6 border-t border-[#accdc0] pt-6 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <PageHeading title={priceTitle} />
        <div className="divide-y divide-[#accdc0]">
          {rates.map(item => <section key={item.code} className="bg-[#f9fcf8] p-4">
            <h3 className="font-bold text-[#153c39]">{item.code} | {item.name}</h3>
            <p className="mt-2 text-sm">{item.duration}</p>
            {item.pricing ? <ul className="mt-3 list-disc space-y-2 pl-5 text-sm">
              <li>{currency(item.pricing.dailyRateIdr)} {view.locale === "en" ? "per day, up to" : "per hari, hingga"} {item.pricing.includedParticipants} {view.locale === "en" ? "participants" : "peserta"}</li>
              <li>{currency(item.pricing.additionalParticipantRateIdr)} {view.locale === "en" ? "per extra participant per day" : "per peserta tambahan per hari"}</li>
            </ul> : <p className="mt-2 text-sm">{view.locale === "en" ? "Rates depend on the agreed scope." : "Biaya ditentukan sesuai ruang lingkup yang disepakati."}</p>}
          </section>)}
        </div>
      </div>
      <Folio label={pages[4]} number={5} total={pages.length} />
    </div>] : []),
    <div key="next" className="flex min-h-full flex-col">
      <div className="mb-7 grid gap-6 border-t border-[#accdc0] pt-6 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <PageHeading title={t.next} />
        <div className="bg-[#153f3a] p-5 text-white">
          <p className="text-base font-medium leading-relaxed">{proposal.nextStep || t.nextBody}</p>
          {discussion && <a href={discussion} className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-md bg-[#daf1e5] px-4 font-semibold text-[#153f3a]" target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">{view.locale === "en" ? "Book a consultation" : "Janji Temu"}<ArrowRight size={16} aria-hidden="true" /></a>}
        </div>
      </div>
      <div className="mb-8 border-t border-[#accdc0] pt-6"><p className="text-sm leading-6 text-[#334357]">{t.about}</p><ProposalBrand className="mt-6" /><p className="mt-1 text-xs text-[#3b625c]">PT Binahub Solusi Transformasi</p></div>
      <Folio label={pages[lastPage]} number={pages.length} total={pages.length} />
    </div>,
  ];

  return <main className={`${styles.stage} min-h-screen px-4 pb-7 pt-5 text-[#172941] sm:px-8 sm:pt-7`}>
    <div className="mx-auto max-w-[1040px]">
      <header className="mb-5 flex flex-wrap items-center justify-between gap-4 border-b border-[#D7D6D0] pb-4"><div><ProposalBrand /><p className="mt-0.5 text-[10px] font-medium uppercase tracking-[0.15em] text-[#78818A]">{t.confidential}</p></div>{!indicative&&downloadUrl&&<a href={downloadUrl} download referrerPolicy="no-referrer" className="inline-flex min-h-10 items-center gap-2 border border-[#AEB6BF] bg-white px-4 text-xs font-semibold text-[#173560] transition-colors hover:bg-[#E8ECF0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#173560]"><ArrowDownToLine size={15} />{t.download}</a>}</header>
      <div className="mb-3 flex items-center justify-between gap-4 text-[11px] font-medium text-[#6B7683]"><span>{pages[page]} · {page + 1} / {pages.length}</span><span className="hidden sm:inline">{t.keyboard}</span></div>
      <div className={`${styles.book} relative mx-auto h-[min(76vh,850px)] min-h-[550px] max-w-[760px] sm:min-h-[610px]`} onTouchStart={(event) => { touchStart.current = { x: event.touches[0].clientX, y: event.touches[0].clientY }; }} onTouchEnd={(event) => { const start = touchStart.current; touchStart.current = null; if (!start) return; const dx = event.changedTouches[0].clientX - start.x; const dy = event.changedTouches[0].clientY - start.y; if (Math.abs(dx) > 65 && Math.abs(dx) > Math.abs(dy) * 1.3) changePage(page + (dx < 0 ? 1 : -1)); }}>
        <AnimatePresence mode="wait" initial={false}>
          <motion.article key={page} className={`${styles.sheet} absolute inset-0 overflow-y-auto ${page > 0 ? "px-7 py-8 sm:px-12 sm:py-11" : ""}`} initial={reducedMotion ? false : { rotateY: direction > 0 ? 20 : -20, opacity: 0.3 }} animate={{ rotateY: 0, opacity: 1 }} exit={reducedMotion ? { opacity: 0 } : { rotateY: direction > 0 ? -75 : 75, opacity: 0.2 }} transition={{ duration: reducedMotion ? 0 : 0.46, ease: [0.22, 1, 0.36, 1] }} aria-label={`${pages[page]}, ${page + 1} / ${pages.length}`}>
            {content[page]}
          </motion.article>
        </AnimatePresence>
      </div>
      <nav className="mx-auto mt-5 flex max-w-[760px] items-center justify-between gap-4" aria-label="Navigasi halaman proposal"><button type="button" onClick={() => changePage(page - 1)} disabled={page === 0} aria-label={t.previous} className="inline-flex min-h-11 items-center gap-2 px-3 text-sm font-medium text-[#173560] disabled:cursor-not-allowed disabled:opacity-35"><ArrowLeft size={17} /><span className="hidden sm:inline">{t.previous}</span></button><div className="flex items-center gap-2">{pages.map((label, index) => <button key={label} type="button" onClick={() => changePage(index)} aria-label={`${label}, ${index + 1} / ${pages.length}`} aria-current={index === page ? "page" : undefined} className={`h-2 rounded-full transition-all ${index === page ? "w-6 bg-[#173560]" : "w-2 bg-[#BFC4C9] hover:bg-[#758292]"}`} />)}</div><button type="button" onClick={() => changePage(page + 1)} disabled={page === pages.length - 1} aria-label={t.following} className="inline-flex min-h-11 items-center gap-2 px-3 text-sm font-medium text-[#173560] disabled:cursor-not-allowed disabled:opacity-35"><span className="hidden sm:inline">{t.following}</span><ArrowRight size={17} /></button></nav>
    </div>
  </main>;
}
