import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {afterEach,describe,expect,it,vi} from 'vitest';
import {assessmentDashboard} from '@/test/fixtures/assessment-admin';
import type {PipelineLeadRecord} from '../_lib/types';
import { WorkGuideAccount } from "@/components/work-guide";
import {ClientDeliveryPanel} from './client-delivery-panel';
import {clientJourneyFixture} from '@/test/fixtures/client-journey';
afterEach(()=>{cleanup();window.history.replaceState(null,'','/');});
describe('won opportunity handoff entry',()=>{
  it('shows agreed indicators separately from impact and opens the existing project form without saving',()=>{
    const {data}=clientJourneyFixture(),action=vi.fn();
    render(<ClientDeliveryPanel data={data} onAction={action} onRefresh={vi.fn()}/>);
    expect(screen.getByText(/Indikator adalah acuan evaluasi/)).toBeVisible();
    expect(screen.getByText(/Peluang lanjutan belum merupakan order/)).toBeVisible();
    expect(screen.queryByText('Riwayat Aktivitas')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button',{name:'Lengkapi tujuan & indikator'}));
    expect(screen.getByLabelText('Tujuan pelaksanaan')).toHaveValue('');
    expect(screen.getByRole('textbox',{name:/^Indikator keberhasilan/})).toHaveValue('');
    expect(action).not.toHaveBeenCalled();
  });
  it('shows the exact linked Self Diagnostic brief without submitting the handoff',async()=>{
    const {data,lead}=clientJourneyFixture();data.clientAccounts=[];data.deliveryProjects=[];
    window.history.replaceState(null,'',`/admin/clients?lead=${lead.id}`);
    const action=vi.fn().mockResolvedValue({ proposal: null });
    render(<ClientDeliveryPanel data={data} onAction={action} onRefresh={vi.fn()}/>);
    await screen.findByText(/Peluang ini berasal dari pipeline/);
    expect(screen.getByRole('dialog')).toHaveTextContent(data.assessments[0].challenge!);
    expect(screen.getByRole('dialog')).toHaveTextContent('bukan ukuran hasil yang sudah disepakati');
    expect(action).toHaveBeenCalledTimes(1);
    expect(action.mock.calls[0][1].method).toBeUndefined();
  });
  it('prefills a won lead without creating a client or reopening after refresh',async()=>{
    const lead={id:'won-1',company:'Synthetic Company',name:'Synthetic',email:'synthetic@example.invalid',opportunityStage:'won',opportunityOwner:'owner@example.invalid'} as PipelineLeadRecord;
    const data={...assessmentDashboard([]),pipelineLeads:[lead]};const action=vi.fn().mockResolvedValue({ proposal: null }),refresh=vi.fn();
    window.history.replaceState(null,'','/admin/clients?lead=won-1');
    const view=render(<ClientDeliveryPanel data={data} onAction={action} onRefresh={refresh}/>);
    expect(screen.getByRole('dialog')).toBeVisible();expect(screen.getByLabelText('Nama proyek awal')).toHaveValue('Synthetic Company — Pelaksanaan Awal');
    expect(screen.getByLabelText('Penanggung jawab komersial')).toHaveValue('owner@example.invalid');
    await screen.findByText(/Peluang ini berasal dari pipeline/);
    expect(action).toHaveBeenCalledTimes(1);expect(screen.getByRole('button',{name:'Buat klien & serahkan'})).toBeDisabled();
    fireEvent.click(screen.getByRole('button',{name:'Tutup modal'}));view.rerender(<ClientDeliveryPanel data={{...data}} onAction={action} onRefresh={refresh}/>);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();expect(action).toHaveBeenCalledTimes(1);
  });
  it("confirms selected program values and links the same delivery program from the project", async () => {
    const { data, lead } = clientJourneyFixture();
    const initial: typeof data = { ...data, deliveryProjects: [], clientAccounts: [] };
    const programId = "40000000-0000-4000-8000-000000000001";
    const proposalId = "50000000-0000-4000-8000-000000000001";
    const deal = { proposalId, totalIdr: 26_000_000, additionalValueIdr: 2_000_000,
      items: [{ code: "SS-01", name: "Kepemimpinan", valueIdr: 24_000_000 }] };
    const project = { ...data.deliveryProjects![0], engagementId: programId, confirmedDeal: deal };
    const action = vi.fn().mockResolvedValueOnce({ proposal: {
      id: proposalId, revision: 1, additionalValueIdr: 2_000_000,
      items: [{ code: "SS-01", name: "Kepemimpinan", total: 25_000_000 }, { code: "SS-02", name: "Kolaborasi", total: 10_000_000 }],
    } }).mockResolvedValueOnce({ result: { account: { id: project.clientAccountId }, project: { id: project.id } } });
    window.history.replaceState(null, "", `/admin/clients?lead=${lead.id}`);
    const refresh = vi.fn().mockResolvedValue(undefined);
    const panel = (dashboard: typeof initial) => <WorkGuideAccount.Provider value="test-admin">
      <ClientDeliveryPanel data={dashboard} onAction={action} onRefresh={refresh} />
    </WorkGuideAccount.Provider>;
    const view = render(panel(initial));
    const confirm = await screen.findByRole("button", { name: "Konfirmasi & serahkan" });
    expect(screen.getByText(/Rp\s*37\.000\.000/)).toBeVisible();
    expect(screen.getByRole("complementary", {name:"Panduan kerja"}))
      .toHaveTextContent("Periksa program dan nilai final");
    fireEvent.click(screen.getByRole("checkbox", { name: /SS-02/ }));
    fireEvent.change(screen.getByLabelText("Nilai final SS-01 (Rp)"), { target: { value: "" } });
    expect(confirm).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Nilai final SS-01 (Rp)"), { target: { value: "24000000" } });
    expect(screen.getByText(/Rp\s*26\.000\.000/)).toBeVisible();
    fireEvent.click(confirm);
    expect(action.mock.calls[1][1]).toMatchObject({ method: "POST" });
    expect(JSON.parse(action.mock.calls[1][1].body)).toMatchObject({
      leadId: lead.id, confirmation: { proposalId, additionalValueIdr: 2_000_000, items: [{ code: "SS-01", valueIdr: 24_000_000 }] },
    });
    await vi.waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
    view.rerender(panel({ ...initial, clientAccounts: data.clientAccounts!, deliveryProjects: [project] }));
    expect(screen.getByRole("complementary", {name:"Panduan kerja"}))
      .toHaveTextContent("Lengkapi tujuan & indikator");
    expect(screen.getByRole("link", { name: "Buat penugasan di AMS" }))
      .toHaveAttribute("href", `https://ams.binahub.id/admin/assignments?programId=${programId}`);
  });
  it("shows the consultant agreement and only confirms kickoff when admin checks it", async () => {
    const { data } = clientJourneyFixture();
    const project = data.deliveryProjects![0];
    project.startDate = "2026-12-14";
    project.endDate = "2026-12-15";
    project.deliveryBrief = {
      startDate: project.startDate, endDate: project.endDate, format: "offline",
      location: "Jakarta", pic: "Rina", scope: "Lokakarya dua hari",
    };
    project.deliveryGoal = "Perkuat koordinasi";
    project.successMetrics = ["Observasi atasan"];
    project.kickoffReview = { goal: false, indicators: project.successMetrics };
    const action = vi.fn().mockResolvedValue({});
    render(<ClientDeliveryPanel data={data} onAction={action} onRefresh={vi.fn()} />);
    expect(screen.getByText("14 Desember 2026 – 15 Desember 2026")).toBeVisible();
    expect(screen.getByText("Lokakarya dua hari")).toBeVisible();
    expect(screen.getByText("Konfirmasi saat pertemuan awal")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: /^Proyek$/ }));
    expect(screen.getByLabelText("Tujuan pelaksanaan")).toHaveValue("Perkuat koordinasi");
    const checkbox = screen.getByRole("checkbox", { name: "Tujuan dan indikator sudah dikonfirmasi bersama klien" });
    expect(checkbox).not.toBeChecked();
    fireEvent.click(checkbox);
    fireEvent.click(screen.getByRole("button", { name: "Simpan proyek" }));
    expect(JSON.parse(action.mock.calls[0][1].body)).toMatchObject({
      payload: { projectId: project.id, confirmKickoff: true, successMetrics: ["Observasi atasan"] },
    });
  });
  it('never opens a handoff for a lead that has not won',()=>{
    const data={...assessmentDashboard([]),pipelineLeads:[{id:'open-1',opportunityStage:'proposal'} as PipelineLeadRecord]};
    window.history.replaceState(null,'','/admin/clients?lead=open-1');
    render(<ClientDeliveryPanel data={data} onAction={vi.fn()} onRefresh={vi.fn()}/>);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
