import { render,screen } from '@testing-library/react';
import { describe,it,expect } from 'vitest';
import { SpinReport } from './spin-report';
import { spinSyntheticReport } from '@/test/fixtures/spin-report';

describe('consulting report dashboard',()=>{
 it('includes context in the table without duplicating the underlying snapshot',()=>{
  render(<SpinReport report={{...spinSyntheticReport,summary:{...spinSyntheticReport.summary,situation:'Konteks satu · Konteks dua'},snapshot:[{label:'Kebutuhan',value:'Kebutuhan A; Kebutuhan B'}]}}/>);
  expect(screen.getByText('Konteks satu').tagName).toBe('LI');
  expect(screen.getByText('Konteks dua').tagName).toBe('LI');
  expect(screen.queryByText(/Kebutuhan A/)).not.toBeInTheDocument();
 });
 it('keeps the complete sequence of answers in the table',()=>{
  render(<SpinReport report={{...spinSyntheticReport,summary:{...spinSyntheticReport.summary,problem:'Koordinasi belum lancar. · Informasi berbeda.; Proses berubah. · Dukungan terbatas. · Hambatan lainnya.'}}}/>);
  expect(screen.getByText('Koordinasi belum lancar.').tagName).toBe('LI');
  expect(screen.getByText('Hambatan lainnya.').tagName).toBe('LI');
  expect(screen.getByText('Dukungan terbatas.')).toBeInTheDocument();
 });
 it('shows program evidence and competencies in the report and prices only in the indicative proposal',()=>{
  const {rerender}=render(<SpinReport report={spinSyntheticReport}/>);
  expect(screen.getByRole('heading',{name:'Arah Pengembangan'})).toBeInTheDocument();
  expect(screen.getByRole('table')).toBeInTheDocument();
  expect(screen.getByText('Meeting Leadership')).toBeInTheDocument();
  expect(screen.queryByText(/Rp\s*25\.000\.000/)).not.toBeInTheDocument();
  expect(screen.getByRole('heading',{name:'Opsi Pengembangan'})).toBeInTheDocument();
  expect(screen.getByRole('heading',{name:'Kompetensi inti'})).toBeInTheDocument();
  expect(screen.getByRole('heading',{name:'Kompetensi pendukung'})).toBeInTheDocument();
  expect(screen.getByRole('heading',{name:'Hasil yang dibawa peserta'})).toBeInTheDocument();
  expect(screen.getByText('Desain agenda dan fasilitasi diskusi.')).toBeVisible();
  rerender(<SpinReport report={spinSyntheticReport} indicative/>);
  expect(screen.getByText(/Rp\s*25\.000\.000/)).toBeInTheDocument();
  expect(screen.queryByText(/total sebelum pajak/i)).not.toBeInTheDocument();
 });
 it('shows a delivery note from the report snapshot only on its selected program',()=>{
  const note='Catatan resmi pada halaman program.';
  render(<SpinReport report={{...spinSyntheticReport,solutions:[{...spinSyntheticReport.solutions[0],deliveryNote:note}]}}/>);
  expect(screen.getByRole('heading',{name:'Catatan pelaksanaan'})).toBeInTheDocument();
  expect(screen.getByText(note)).toBeVisible();
 });
 it('displays verified catalog options for review without suggesting a definite offer or price',()=>{
  render(<SpinReport report={{...spinSyntheticReport,solutions:[],exploration:spinSyntheticReport.solutions,investments:[],advisory:{status:'review_required',title:'Opsi program untuk dibahas bersama',description:'Kebutuhan proses dan pembelajaran perlu diselaraskan.',reasons:['Pelatihan saja belum cukup.']}}}/>);
  expect(screen.getByRole('heading',{name:'Meeting Excellence & Facilitation'})).toBeInTheDocument();
  expect(screen.getByText('Pelatihan saja belum cukup.')).toBeInTheDocument();
  expect(screen.getByRole('link',{name:'Diskusikan program ini'})).toBeInTheDocument();
  expect(screen.queryByText('Disesuaikan setelah konsultasi')).not.toBeInTheDocument();
  expect(screen.queryByText(/25\.000\.000/)).not.toBeInTheDocument();
 });
 it('offers direct booking instead of a proposal when opening an empty report through an old link',()=>{
  const bookingUrl='https://cal.com/binahub/konsultasi-hasil';
  render(<SpinReport report={{...spinSyntheticReport,solutions:[],investments:[],bookingUrl}} indicative indicativeHref="/contoh"/>);
  expect(screen.getByRole('heading',{name:'Ringkasan Kebutuhan'})).toBeInTheDocument();
  expect(screen.getByRole('link',{name:'Janji Temu'})).toHaveAttribute('href',bookingUrl);
  expect(screen.queryByText('Diagnosis Tim/Organisasi')).not.toBeInTheDocument();
  expect(screen.queryByText('Preliminary Proposal')).not.toBeInTheDocument();
 });
});
