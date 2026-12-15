'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { ArrowUp, ArrowUpRight } from 'lucide-react';
import { peCombinedScore } from '@/lib/pe-combined-score';
import type { PEReport } from '@/lib/individual-assessment';
import styles from './pe-individual-report.module.css';

type Area = PEReport['areas'][number];
type Method = Area['selfReport'] | Area['sjt'];
const sections = [
  ['ringkasan', 'Ringkasan eksekutif'],
  ['profil', 'Profil hasil diagnosis'],
  ['analisis', 'Analisis temuan'],
  ['rencana', 'Prioritas dan rencana tindakan'],
  ['program', 'Pengembangan lanjutan'],
  ['metodologi', 'Metodologi dan privasi'],
] as const;
const areaTranslations: Record<string, string> = {
  'PE-02': 'Pengembangan diri',
  'PE-04': 'Adaptabilitas',
  'PE-06': 'Pengelolaan tekanan',
};
const relevance: Record<string, string> = { high: 'Sangat relevan', normal: 'Relevan', low: 'Kurang relevan' };
const decimal = new Intl.NumberFormat('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const localDate = new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeZone: 'Asia/Jakarta' });
const localTime = new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Asia/Jakarta' });
const evidenceScore = (method: Method) => method.status === 'scored' && Number.isFinite(method.score) ? method.score : null;
const combined = (area: Area) => peCombinedScore(evidenceScore(area.selfReport), evidenceScore(area.sjt));
const score = (value: number | null) => value === null ? '—' : decimal.format(value);
const titleFor = (code: string, name: string) => areaTranslations[code] ?? name;

function dateLabel(value?: string | null, format = localDate) {
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isFinite(parsed.getTime()) ? format.format(parsed) : null;
}

function Contents() {
  const [active, setActive] = useState<string>(sections[0][0]);
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const nodes = sections.map(([id]) => document.getElementById(id)).filter((node) => node !== null);
    const observer = new IntersectionObserver(() => {
      const current = [...nodes].reverse().find(node => node.getBoundingClientRect().top <= 100) ?? nodes[0];
      if (current) setActive(current.id);
    }, { rootMargin: '-99px 0px 0px 0px' });
    nodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, []);

  function jump(id: string) {
    const section = document.getElementById(id);
    if (!section) return;
    setActive(id);
    window.history.replaceState(window.history.state, '', '#' + id);
    section.focus({ preventScroll: true });
    section.scrollIntoView();
  }

  return <nav aria-label="Daftar isi laporan" className={styles.contents}>
    <div className={styles.desktopContents}>
      <p>Daftar isi</p>
      <ol>{sections.map(([id, name], index) => <li key={id}>
        <a href={'#' + id} aria-current={active === id ? 'location' : undefined} onClick={event => {
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
          jump(id);
        }}><span aria-hidden="true">0{index + 1}</span>{name}</a>
      </li>)}</ol>
    </div>
    <label className={styles.mobileContents}>Daftar isi
      <select value={active} onChange={event => jump(event.target.value)}>
        {sections.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
      </select>
    </label>
  </nav>;
}

function Section({ index, children }: { index: number; children: ReactNode }) {
  const [id, title] = sections[index];
  return <section id={id} tabIndex={-1} aria-labelledby={id + '-judul'} className={styles.section}>
    <header className={styles.sectionTitle}>
      <span aria-hidden="true">0{index + 1}</span><h2 id={id + '-judul'}>{title}</h2>
    </header>
    {children}
  </section>;
}

function ScoreBar({ label, value, tone = 'brand' }: { label: string; value: number | null; tone?: 'brand' | 'accent' | 'method' }) {
  return <div className={styles.barRow}>
    <span>{label}</span>
    {value === null ? <span className={styles.missing}>Bukti belum cukup</span> : <>
      <svg viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true" focusable="false" className={styles.bar}>
        <rect width="100" height="10" rx="1" className={styles.track} />
        <path d="M25 0V10 M50 0V10 M75 0V10" className={styles.gridline} />
        <rect width={value} height="10" rx="1" className={styles[tone]} />
        {value === 0 && <line x1="0" x2="0" y1="0" y2="10" className={styles[tone]} vectorEffect="non-scaling-stroke" strokeWidth="4" />}
      </svg>
      <strong>{score(value)}</strong>
    </>}
  </div>;
}

function Profile({ areas, firstPriority }: { areas: Area[]; firstPriority?: string }) {
  if (!areas.length) return <p>Belum ada profil area yang dapat ditampilkan.</p>;
  return <figure className={styles.profile}>
    <figcaption>Skala 0–100. Angka gabungan memakai bobot yang sama untuk pengalaman kerja dan studi kasus.</figcaption>
    <div className={styles.axis} aria-hidden="true"><span/><div><span>0</span><span>50</span><span>100</span></div><span/></div>
    <ol className={styles.profileList}>
      {areas.map(area => {
        const work = evidenceScore(area.selfReport), situation = evidenceScore(area.sjt);
        const primary = area.code === firstPriority;
        return <li key={area.code}>
          <div className={styles.profileName}><h3>{area.name}</h3>{primary && <span>Prioritas utama</span>}</div>
          <ScoreBar label="Gabungan" value={combined(area)} tone={primary ? 'accent' : 'brand'} />
          <ScoreBar label="Pengalaman kerja" value={work} tone="method" />
          <ScoreBar label="Studi kasus" value={situation} tone="method" />
          {work !== null && situation !== null && <p className={styles.gap}>Selisih {score(Math.abs(work - situation))} poin</p>}
        </li>;
      })}
    </ol>
  </figure>;
}

function Evidence({ area }: { area: Area }) {
  const work = area.selfReport, situation = area.sjt;
  return <details className={styles.evidence}>
    <summary>Dasar analisis</summary>
    <dl>
      <div><dt>Pengalaman kerja</dt><dd>{work.validCount} respons valid{work.expectedCount != null && ' dari ' + work.expectedCount} · {work.naCount} NA{work.missingCount != null && ' · ' + work.missingCount + ' belum dijawab'}</dd></div>
      <div><dt>Studi kasus</dt><dd>{situation.validCount} respons valid{situation.expectedCount != null && ' dari ' + situation.expectedCount}{situation.missingCount != null && ' · ' + situation.missingCount + ' belum dijawab'}</dd></div>
    </dl>
  </details>;
}

function observation(area: Area) {
  const work = evidenceScore(area.selfReport), situation = evidenceScore(area.sjt);
  if (work === null || situation === null) {
    if (work === null && situation === null) return 'Bukti pada kedua metode belum cukup untuk menampilkan skor gabungan.';
    return 'Bukti ' + (work === null ? 'pengalaman kerja' : 'studi kasus') + ' belum cukup untuk menghitung skor gabungan.';
  }
  if (work === situation) return 'Kedua metode menghasilkan skor yang sama, yaitu ' + score(work) + ' dari 100.';
  return 'Skor ' + (work > situation ? 'pengalaman kerja' : 'studi kasus') + ' lebih tinggi ' + score(Math.abs(work - situation)) + ' poin. Perbedaan ini dapat menjadi bahan refleksi saat memilih latihan.';
}

function ProgramLink({ solution }: { solution: NonNullable<PEReport['solutions']>['items'][number] }) {
  const fallback = 'https://binahub.id/id/pricing/';
  const code = solution.code;
  // The stored URL can point to the old app catalog. Preserve the public report's catalog routing.
  const url = code && /^SS-\d{2}$/.test(code) ? fallback + '?solution=' + encodeURIComponent(code) : fallback;
  return <a href={url} target="_blank" rel="noopener noreferrer" aria-label={'Lihat program ' + solution.title + ' (tab baru)'}>
    Lihat program <ArrowUpRight size={15} aria-hidden="true" />
  </a>;
}

export function PEIndividualReport({ report, retentionUntil, consultation, privacy }: {
  report: PEReport; retentionUntil: string; consultation?: ReactNode; privacy?: ReactNode;
}) {
  const { areas, priorities, summary } = report;
  const first = priorities[0];
  const ranked = areas.flatMap(area => {
    const value = combined(area);
    return value === null ? [] : [{ area, value }];
  }).sort((left, right) => right.value - left.value);
  const highest = ranked[0]?.value;
  const leaders = highest == null ? [] : ranked.filter(item => item.value === highest);
  const analysisOrder = [...priorities.flatMap(item => areas.filter(area => area.code === item.code)),
    ...areas.filter(area => !priorities.some(item => item.code === area.code))];
  const roles = summary?.role?.trim();
  const goal = report.goal?.trim() || summary?.goal?.trim();
  const assessmentDate = dateLabel(report.metadata?.assessmentDate);
  const expiration = dateLabel(retentionUntil, localTime);
  const practices = priorities.flatMap(item => item.practice ? [item.practice] : []);
  const followUps = [...new Map(practices.flatMap(practice => {
    const date = dateLabel(practice.followUpDate);
    const text = practice.followUp.trim();
    if (!date && !text) return [];
    return [[date + '|' + text, { date, text }]] as const;
  })).values()];
  const contexts = [...new Set(practices.map(practice => practice.context).filter(Boolean))];
  const sharedContext = contexts.length === 1 ? contexts[0] : null;

  return <div className={styles.layout}>
    <a className={styles.skip} href="#isi-laporan">Lewati ke isi laporan</a>
    <Contents />
    <article className={styles.paper} id="isi-laporan" tabIndex={-1}>
      <header className={styles.header}>
        <p className={styles.confidential}>Pribadi &amp; rahasia</p>
        <h1>Laporan Diagnosis Individu</h1>
        <p className={styles.subtitle}>Profil kompetensi dan arah pengembangan profesional</p>
        <dl className={styles.metadata}>
          {roles && <div><dt>Peran</dt><dd>{roles}</dd></div>}
          {assessmentDate && <div><dt>Tanggal diagnosis</dt><dd>{assessmentDate}</dd></div>}
          <div><dt>Cakupan</dt><dd>{areas.length} area</dd></div>
          {summary && <div><dt>Kelengkapan</dt><dd>{summary.answeredCount} dari {summary.expectedCount} jawaban</dd></div>}
        </dl>
        {goal && <div className={styles.goal}><h2>Tujuan pengembangan</h2><p>{goal}</p></div>}
      </header>

      <Section index={0}>
        <h3 className={styles.headline}>{first
          ? titleFor(first.code, first.name) + ' menjadi fokus utama pengembangan Anda.'
          : 'Gunakan profil ini untuk memilih titik awal pengembangan.'}</h3>
        {report.narrative?.personalSummary ? <p>{report.narrative.personalSummary}</p>
          : first && <p>{ranked.length >= 2 && leaders.length === 1
            ? 'Skor ' + leaders[0].area.name + ' paling tinggi di antara area yang memiliki skor gabungan. '
            : ''}{goal
              ? 'Gunakan prioritas di bawah untuk memilih latihan yang mendukung tujuan pengembangan Anda.'
              : 'Gunakan prioritas di bawah untuk memilih satu situasi kerja sebagai titik awal latihan.'}</p>}
        <ul className={styles.findings}>
          {leaders.length > 0 && <li><strong>Skor gabungan tertinggi</strong><span>{leaders.map(item => item.area.name).join(', ')} · {score(highest ?? null)} dari 100</span></li>}
          {first && <li><strong>Prioritas utama</strong><span>{first.name}. {first.reason}</span></li>}
          {priorities.length > 1 && <li><strong>Fokus berikutnya</strong><span>{priorities.slice(1).map(item => item.name).join(', ')}</span></li>}
          {!first && <li>Belum ada area yang memenuhi kriteria untuk menjadi fokus latihan.</li>}
        </ul>
        <p className={styles.note}>{report.notice}</p>
      </Section>

      <Section index={1}>
        <Profile areas={areas} firstPriority={first?.code} />
        {areas.length > 0 && <p className={styles.note}>{report.narrative?.scoreInterpretation ?? 'Bandingkan pengalaman kerja dan pilihan pada studi kasus untuk menemukan situasi yang layak direfleksikan. Skor menunjukkan pola jawaban pada kedua metode.'}</p>}
      </Section>

      <Section index={2}>
        {!analysisOrder.length && <p>Belum ada area yang dapat dianalisis.</p>}
        {analysisOrder.map(area => <article key={area.code} className={styles.analysis}>
          <div className={styles.analysisTitle}>
            <div><h3>{area.name}</h3>{areaTranslations[area.code] && <p>{areaTranslations[area.code]}</p>}</div>
            {relevance[area.relevance] && <span>{relevance[area.relevance]}</span>}
          </div>
          {area.definition?.trim() && <p>{area.definition}</p>}
          <p className={styles.inlineScores}>Gabungan <strong>{score(combined(area))}</strong> · Pengalaman kerja <strong>{score(evidenceScore(area.selfReport))}</strong> · Studi kasus <strong>{score(evidenceScore(area.sjt))}</strong></p>
          <dl className={styles.analysisCopy}>
            <div><dt>Apa yang ditemukan?</dt><dd>{observation(area)}</dd></div>
            <div><dt>Mengapa relevan?</dt><dd>{area.relevance === 'high'
              ? 'Anda menandai area ini sebagai sangat relevan. Pertimbangkan kaitannya dengan tujuan pengembangan di atas.'
              : (priorities.find(item => item.code === area.code)?.reason ?? (relevance[area.relevance] ? 'Relevansi yang Anda pilih untuk pekerjaan Anda: ' + relevance[area.relevance].toLowerCase() + '.' : 'Tinjau area ini sesuai dengan kebutuhan pekerjaan dan tujuan Anda.'))}</dd></div>
            {(area.practice?.focus || area.interpretation) && <div><dt>Arah pengembangan</dt><dd>{area.practice?.focus || area.interpretation}</dd></div>}
          </dl>
          <Evidence area={area}/>
        </article>)}
      </Section>

      <Section index={3}>
        {sharedContext && <p>{sharedContext}</p>}
        {!sharedContext && priorities.length > 0 && (roles || goal) && <p>Pilih situasi latihan yang berkaitan dengan {goal ? 'tujuan pengembangan Anda' : 'peran Anda sebagai ' + roles}.</p>}
        {!priorities.length && <p>Belum ada urutan latihan. Gunakan profil hasil untuk memulai percakapan pengembangan.</p>}
        {priorities.length > 0 && <ol className={styles.roadmap}>{priorities.map((item, index) => <li key={item.code}>
          <span className={styles.order} aria-hidden="true">{index + 1}</span>
          <div>
            <h3>{item.name}</h3>
            <p>{item.reason}</p>
            {report.narrative?.developmentRationale.filter(entry => entry.code === item.code && entry.text !== item.reason)
              .slice(0, 1).map(entry => <p key={entry.code}>{entry.text}</p>)}
            {item.practice && <dl>
              <div><dt>Tindakan praktis</dt><dd>{item.practice.focus}{!sharedContext && item.practice.context && <p>{item.practice.context}</p>}</dd></div>
              <div><dt>Indikator perkembangan</dt><dd>{item.practice.successIndicator}</dd></div>
            </dl>}
          </div>
        </li>)}</ol>}
        {followUps.length > 0 && <div className={styles.followUp}>
          <h3>Tinjauan latihan</h3>
          {followUps.map(({ date, text }) => <p key={date + '|' + text}>
            {date && !text.includes(date) && <>Saran evaluasi pada {date}. </>}
            {text || 'Jadwalkan pertemuan secara terpisah jika Anda ingin membahas hasil latihan.'}
          </p>)}
        </div>}
      </Section>

      <Section index={4}>
        {report.solutions?.items.length ? <ul className={styles.programs}>{report.solutions.items.map(item => <li key={item.code ?? item.title}>
          <h3>{item.title}</h3>
          <p>{report.narrative?.programRationale.find(entry => entry.code === item.code)?.text ?? item.reason}</p>
          <ProgramLink solution={item}/>
        </li>)}</ul> : <p>{report.solutions?.status === 'unavailable'
          ? 'Pilihan program sedang tidak tersedia.' : 'Belum ada pilihan program untuk hasil ini.'}</p>}
        {consultation && <div className={styles.consultation}>{consultation}</div>}
      </Section>

      <Section index={5}>
        <h3>Cara membaca hasil</h3>
        <p>{report.methodology}</p>
        {!/tiga bulan terakhir/i.test(report.methodology) && <p>Pengalaman kerja memakai skala frekuensi 1–5 untuk tiga bulan terakhir. Respons NA dikeluarkan dari perhitungan. Skor tampil mulai dari tiga dari empat respons valid. Skor studi kasus tampil setelah kedua skenario dijawab.</p>}
        <p>Skor gabungan memakai bobot yang sama dan memerlukan kedua skor metode.</p>
        <h3>Dasar penentuan prioritas</h3>
        <p>{report.priorityExplanation}</p>
        {report.privacy && <><h3>Akses dan penggunaan data</h3><p>{report.privacy.purpose} {report.privacy.access}</p><p>{report.privacy.process}</p></>}
        <p>{expiration && <>Hasil tersimpan sampai {expiration}. </>}Untuk bantuan, hubungi <a href={'mailto:' + (report.privacy?.contact || 'admin@binahub.id')}>{report.privacy?.contact || 'admin@binahub.id'}</a>.</p>
        {privacy && <div className={styles.privacy}>{privacy}</div>}
      </Section>
      <a href="#isi-laporan" className={styles.backToTop}>Kembali ke awal laporan <ArrowUp size={15} aria-hidden="true" /></a>
    </article>
  </div>;
}
