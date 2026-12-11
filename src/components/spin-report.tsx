import Image from 'next/image';
import { ArrowRight, CircleHelp } from 'lucide-react';
import { type SpinReport as Report } from '@/lib/spin-client';
import styles from './spin-report.module.css';
import { spinSummaryPoints } from '@/lib/spin-summary-points';

function ProgramList({ title, items }: { title: string; items?: string[] }) {
 if (!items?.length) return null;
 return <div className={styles.programGroup}>
  <h4>{title}</h4>
  <ul>{items.map(text=><li key={text}>{text}</li>)}</ul>
 </div>;
}

const money=(amount:number)=>new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0}).format(amount);
export function SpinReport({report:r, indicative=false, indicativeHref}:{report:Report;indicative?:boolean;indicativeHref?:string}){
 const programs=[...r.solutions,...(r.exploration||[])];
 const reviewCodes=new Set((r.exploration||[]).map(program=>program.code));
 const review=!r.solutions.length&&programs.length>0;
 const hasPrograms=programs.length>0;
 const booking=r.bookingUrl||'mailto:admin@binahub.id';
 const externalBooking=r.bookingUrl?{target:'_blank',rel:'noopener noreferrer'}:{};
 const advisory=r.advisory??{
  title:'Arah pengembangan yang direkomendasikan',
  description:'Hubungkan kebutuhan kerja Anda dengan fokus pembelajaran dan program berikut.',
  reasons:[],
 };
 return <article className={styles.report} aria-label="Laporan rekomendasi pengembangan organisasi">
  <header className={styles.masthead}>
   <div><Image src="/brand/binahub-wordmark-tagline.png" width={1213} height={347} sizes="145px" alt="BinaHub" /><h1>{!hasPrograms?'Ringkasan Kebutuhan':indicative?'Preliminary Proposal':'Rekomendasi Program'}</h1><p className={styles.company}>{r.company}</p></div>
   <dl className={styles.reference}><div><dt>Disusun pada</dt><dd>{new Date(r.issuedAt).toLocaleDateString('id-ID',{day:'numeric',month:'long',year:'numeric',timeZone:'Asia/Jakarta'})}</dd></div></dl>
  </header>
  <section className={styles.overview} aria-labelledby="spin-direction-title">
   {!hasPrograms&&<div className={styles.consultation}>
    <div><h2>Konsultasikan kebutuhan Anda dengan tim BinaHub</h2>
     <p>Dalam konsultasi, kita akan menyepakati prioritas tim dan memilih langkah pengembangan yang sesuai.</p></div>
    <a className={styles.action} href={booking} {...externalBooking}>{r.bookingUrl?'Janji Temu':'Hubungi tim BinaHub'}<ArrowRight size={17} aria-hidden="true"/></a>
   </div>}
   {r.executiveSummary && <div className={styles.executiveSummary}>
    <h2>Ringkasan Eksekutif</h2><p>{r.executiveSummary}</p>
   </div>}
   <h2 id="spin-direction-title">Arah Pengembangan</h2>
   <p className={styles.intro}>Berdasarkan jawaban yang Anda sampaikan.</p>
   <table className={styles.needsTable}>
    <thead><tr><th scope="col">Aspek</th><th scope="col">Rincian Temuan &amp; Kondisi Organisasi</th></tr></thead>
    <tbody>{[['Konteks',r.summary.situation],['Tantangan & Upaya',r.summary.problem],['Dampak',r.summary.impact],['Hasil yang Diharapkan',r.summary.outcome]].map(([label,value])=><tr key={label}>
     <th scope="row">{label}</th>
     <td>{value ? <ul className={styles.summaryPoints}>{spinSummaryPoints(value).map((point,index)=><li key={index}>{point}</li>)}</ul> : 'Belum disampaikan.'}</td>
    </tr>)}</tbody>
   </table>
   {hasPrograms&&<div className={styles.advisory}><div className={styles.advisoryHeading}><span className={styles.status}>{review?'Perlu penyelarasan':'Rekomendasi awal'}</span><h3>{advisory.title}</h3></div><p>{advisory.description}</p>
    {advisory.reasons.length>0&&<ul>{advisory.reasons.map(reason=><li key={reason}><CircleHelp size={16} aria-hidden="true"/><span>{reason}</span></li>)}</ul>}
   </div>}
  </section>
  {hasPrograms&&<section className={styles.section} aria-labelledby="spin-programs-title">
   <h2 id="spin-programs-title">Opsi Pengembangan</h2>
   <div>{programs.map(program=>{
    const forReview=reviewCodes.has(program.code);
    const discussion=r.bookingUrl||`mailto:admin@binahub.id?subject=${encodeURIComponent('Diskusi program '+program.name)}`;
    const investment=indicative?r.investments.find(item=>item.name===program.name):undefined;
    const objectives=program.objectives??[...new Set(program.evidence.map(item=>item.objective))];
    const facts=[['Durasi',program.duration],['Kapasitas',program.capacity],['Format',program.format]].filter(([,value])=>value);
    return <section key={program.code} className={styles.program} aria-label={program.name}>
     <div className={styles.programKicker}><span>{[program.serviceBrand,program.code,program.specialProgram?'Special Program':null].filter(Boolean).join(' / ')}</span>
      {forReview&&<span>Untuk konsultasi</span>}
     </div>
     <header className={styles.programHeading}>
      <div><h3>{program.name}</h3>
       {program.descriptor&&<p className={styles.programDescriptor}>{program.descriptor}</p>}
       {program.audience&&<p className={styles.programAudience}>Sasaran peserta · {program.audience}</p>}
      </div>
      {!!facts.length&&<dl className={styles.programFacts}>{facts.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>}
     </header>
     <div className={styles.programGrid}>
      <div>
       <ProgramList title="Sasaran pembelajaran" items={objectives}/>
       <ProgramList title="Hasil yang dibawa peserta" items={program.outputs}/>
      </div>
      <div>
       <ProgramList title="Materi dan aktivitas" items={program.components}/>
       <ProgramList title="Kompetensi inti" items={program.coreCompetencies??program.competencies}/>
       <ProgramList title="Kompetensi pendukung" items={program.supportingCompetencies}/>
       {program.deliveryNote&&<ProgramList title="Catatan pelaksanaan" items={[program.deliveryNote]}/>}
      </div>
     </div>
     {(program.consultationFocus||program.evidence.length>0)&&<div className={styles.programContext}>
      <h4>Kaitan dengan kebutuhan Anda</h4>
      {program.consultationFocus&&<p>{program.consultationFocus}</p>}
      {!!program.evidence.length&&<dl className={styles.evidence}>{program.evidence.map((item,index)=><div key={index}>
       <dt>{item.need}</dt><dd>{item.objective}</dd>
      </div>)}</dl>}
     </div>}
     {investment&&<div className={styles.programInvestment}><h4>Rincian harga</h4><dl>
      {investment.baseAmountIdr!=null&&<div><dt>Tarif dasar</dt><dd>{money(investment.baseAmountIdr)} per hari{investment.dayRateCapacity ? `, hingga ${investment.dayRateCapacity} peserta` : ''}</dd></div>}
      {investment.extraParticipantDayIdr&&<div><dt>Tambahan</dt><dd>{money(investment.extraParticipantDayIdr)} per peserta per hari</dd></div>}
      {!program.duration&&<div><dt>Durasi</dt><dd>{investment.duration}</dd></div>}
      {!program.capacity&&<div><dt>Kapasitas</dt><dd>{investment.capacity}</dd></div>}
     </dl>{!!investment.included.length&&<p className={styles.included}>Termasuk {investment.included.join(' dan ')}.</p>}<p className={styles.note}>{investment.note}</p></div>}
     {forReview&&<a className={styles.secondaryAction} href={discussion} {...externalBooking}>Diskusikan program ini<ArrowRight size={15} aria-hidden="true"/></a>}
    </section>;
   })}</div>
  </section>}
  {hasPrograms&&<section className={styles.section} aria-labelledby="spin-planning-title"><div className={styles.planning}>
   <div><h2 id="spin-planning-title">Sebelum pelaksanaan</h2><p className={styles.intro}>Hal yang perlu dipastikan bersama agar program sesuai kebutuhan.</p><ul className={styles.checklist}>{r.confirmations.map(text=><li key={text}><span className={styles.checkBox} aria-hidden="true"/><span>{text}</span></li>)}</ul><p className={styles.note}>{r.taxNote}</p></div>
   <aside className={styles.next}><h2>Langkah berikutnya</h2><ol><li>Selaraskan sasaran dan prioritas.</li><li>Tentukan peserta, ruang lingkup, dan jadwal.</li><li>Finalisasi proposal dan pelaksanaan.</li></ol><p>Preferensi Anda: {r.nextStep}</p><a className={styles.action} href={booking} {...externalBooking}>{r.bookingUrl?'Janji Temu':'Hubungi tim BinaHub'}<ArrowRight size={17} aria-hidden="true"/></a>{!indicative&&indicativeHref&&<a className={styles.secondaryAction} href={indicativeHref}>Preliminary Proposal<ArrowRight size={17} aria-hidden="true"/></a>}</aside>
  </div></section>}
  <footer className={styles.footer}><p>{r.disclaimer}</p><a href="mailto:admin@binahub.id">admin@binahub.id</a><span>BinaHub · People. Learning. Elevated.</span></footer>
 </article>;
}
