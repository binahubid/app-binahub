import Image from 'next/image';
import { ArrowDown, ArrowRight, Check, CircleHelp } from 'lucide-react';
import { type SpinReport as Report } from '@/lib/spin-client';
import styles from './spin-report.module.css';
import { spinSummaryPoints } from '@/lib/spin-summary-points';

const money=(amount:number)=>new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0}).format(amount);
export function SpinReport({report:r, indicative=false, indicativeHref}:{report:Report;indicative?:boolean;indicativeHref?:string}){
 const programs=[...r.solutions,...(r.exploration||[])];
 const reviewCodes=new Set((r.exploration||[]).map(program=>program.code));
 const review=!r.solutions.length&&programs.length>0;
 const hasPrograms=programs.length>0;
 const options=r.developmentOptions??[
  {title:'Diagnosis Tim/Organisasi',description:'Petakan kekuatan dan kesenjangan di tujuh area pengembangan SDM untuk menentukan prioritas tim.'},
  {title:'Pemetaan kebutuhan bersama konsultan',description:'Bahas satu tantangan utama, tentukan perubahan yang ingin dicapai, dan sepakati cara melihat kemajuannya.'},
 ];
 const advisory=(hasPrograms||r.developmentOptions?r.advisory:undefined)??{
  title:hasPrograms?'Arah pengembangan yang direkomendasikan':'Mulai dengan pemetaan kebutuhan',
  description:hasPrograms?'Hubungkan kebutuhan kerja Anda dengan fokus pembelajaran dan program berikut.':'Pilih langkah awal yang paling sesuai untuk memperjelas prioritas pengembangan tim Anda.',
  reasons:r.advisory?.reasons??[],
 };
 return <article className={styles.report} aria-label="Laporan rekomendasi pengembangan organisasi">
  <header className={styles.masthead}>
   <div><Image src="/brand/binahub-wordmark-tagline.png" width={145} height={44} alt="BinaHub" /><h1>{indicative?'Preliminary Proposal':'Rekomendasi Program'}</h1><p className={styles.company}>{r.company}</p></div>
   <dl className={styles.reference}><div><dt>Disusun pada</dt><dd>{new Date(r.issuedAt).toLocaleDateString('id-ID',{day:'numeric',month:'long',year:'numeric',timeZone:'Asia/Jakarta'})}</dd></div></dl>
  </header>
  <section className={styles.overview} aria-labelledby="spin-direction-title">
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
   <div className={styles.advisory}><div className={styles.advisoryHeading}><span className={styles.status}>{review?'Perlu penyelarasan':hasPrograms?'Rekomendasi awal':'Pemetaan kebutuhan'}</span><h3>{advisory.title}</h3></div><p>{advisory.description}</p>
    {advisory.reasons.length>0&&<ul>{advisory.reasons.map(reason=><li key={reason}><CircleHelp size={16} aria-hidden="true"/><span>{reason}</span></li>)}</ul>}
   </div>
  </section>
  <section className={styles.section} aria-labelledby="spin-programs-title">
   <div className={styles.sectionHeading}><div><h2 id="spin-programs-title">{review?'Opsi program untuk konsultasi':hasPrograms?'Program yang relevan':'Opsi pengembangan'}</h2><p>{review?'Bahas sasaran dan ruang lingkup sebelum menetapkan program.':hasPrograms?'Alasan kecocokan, kompetensi yang dikembangkan, dan hasil program.':'Dua cara untuk memperjelas sasaran pengembangan tim.'}</p></div>{hasPrograms&&<span className={styles.count}>{programs.length} program</span>}</div>
   {programs.length?<div>{programs.map(program=>{
    const discussion=r.bookingUrl||`mailto:admin@binahub.id?subject=${encodeURIComponent('Diskusi program '+program.name)}`;
    const investment=indicative?r.investments.find(item=>item.name===program.name):undefined;
    const objectives=program.objectives??[...new Set(program.evidence.map(item=>item.objective))];
    return <section key={program.code} className={styles.program} aria-label={program.name}>
     <header className={styles.programHeading}><span className={styles.programCode}>{[program.serviceBrand,program.code].filter(Boolean).join(' / ')}{!review&&reviewCodes.has(program.code)?' | Opsi untuk dibahas':''}</span><div><h3>{program.name}</h3>
      {program.descriptor&&<p className={styles.intro}>{program.descriptor}</p>}
      <p className={styles.note}>{[program.audience,program.format,program.duration,program.capacity].filter(Boolean).join(' | ')}</p></div></header>
     <div className={styles.programGrid}><div>
      {!!program.evidence.length&&<><h4>Kenapa program ini relevan?</h4>
       <dl className={styles.evidence}>{program.evidence.map((e,index)=><div key={index}><dt>{e.need}</dt><dd><ArrowDown size={14} aria-hidden="true"/><span>{e.objective}</span></dd></div>)}</dl></>}
      {program.consultationFocus&&<><h4>Tantangan yang Anda pilih</h4><p>{program.consultationFocus}</p></>}
      {!!program.competencies?.length&&<div className={styles.competencies}><h4>Kompetensi yang dikembangkan</h4><ul>{program.competencies.map(name=><li key={name}>{name}</li>)}</ul><p>Fokus pengembangan program, bukan skor atau hasil pengukuran kompetensi Anda.</p></div>}
     </div><aside className={styles.scope}>
      {objectives.length>0&&<><h4>Sasaran/Tujuan yang Diharapkan</h4><ul className={styles.outputs}>{objectives.map(text=><li key={text}><Check size={15} aria-hidden="true"/><span>{text}</span></li>)}</ul></>}
      {investment&&<><h4>Rincian harga</h4><dl>
       {investment.baseAmountIdr!=null&&<div><dt>Tarif dasar</dt><dd>{money(investment.baseAmountIdr)} per hari{investment.dayRateCapacity ? `, hingga ${investment.dayRateCapacity} peserta` : ''}</dd></div>}
       {investment.extraParticipantDayIdr&&<div><dt>Tambahan</dt><dd>{money(investment.extraParticipantDayIdr)} per peserta per hari</dd></div>}
       <div><dt>Durasi</dt><dd>{investment.duration}</dd></div><div><dt>Kapasitas</dt><dd>{investment.capacity}</dd></div>
      </dl>{!!investment.included.length&&<p className={styles.included}>Termasuk {investment.included.join(' dan ')}.</p>}<p className={styles.note}>{investment.note}</p></>}
      {reviewCodes.has(program.code)&&<a className={styles.secondaryAction} href={discussion} {...(r.bookingUrl?{target:"_blank",rel:"noopener noreferrer"}:{})}>Diskusikan program ini<ArrowRight size={15} aria-hidden="true"/></a>}
     </aside></div>
     {program.components.length>0&&<details className={styles.details}><summary>Lihat materi dan komponen program</summary><ul>{program.components.map(text=><li key={text}>{text}</li>)}</ul></details>}
    </section>;
   })}</div>:<div className={styles.developmentOptions}>{options.map(option=><div className={styles.empty} key={option.title}><h3>{option.title}</h3><p>{option.description}</p></div>)}</div>}
  </section>
  <section className={styles.section} aria-labelledby="spin-planning-title"><div className={styles.planning}>
   <div><h2 id="spin-planning-title">Sebelum pelaksanaan</h2><p className={styles.intro}>Hal yang perlu dipastikan bersama agar program sesuai kebutuhan.</p><ul className={styles.checklist}>{r.confirmations.map(text=><li key={text}><span className={styles.checkBox} aria-hidden="true"/><span>{text}</span></li>)}</ul><p className={styles.note}>{r.taxNote}</p></div>
   <aside className={styles.next}><h2>Langkah berikutnya</h2><ol><li>Selaraskan sasaran dan prioritas.</li>{hasPrograms?<><li>Tentukan peserta, ruang lingkup, dan jadwal.</li><li>Finalisasi proposal dan pelaksanaan.</li></>:<li>Tentukan langkah pengembangan bersama konsultan.</li>}</ol><p>Preferensi Anda: {r.nextStep}</p><a className={styles.action} href={r.bookingUrl||'mailto:admin@binahub.id'} {...(r.bookingUrl?{target:'_blank',rel:'noopener noreferrer'}:{})}>{r.bookingUrl?'Janji Temu':'Hubungi tim BinaHub'}<ArrowRight size={17} aria-hidden="true"/></a>{!indicative&&indicativeHref&&<a className={styles.secondaryAction} href={indicativeHref}>Preliminary Proposal<ArrowRight size={17} aria-hidden="true"/></a>}</aside>
  </div></section>
  <footer className={styles.footer}><p>{r.disclaimer}</p><a href="mailto:admin@binahub.id">admin@binahub.id</a><span>BinaHub · People. Learning. Elevated.</span></footer>
 </article>;
}
