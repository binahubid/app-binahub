import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { consultantRequest, downloadConsultantFile, submitConsultantPdf } from "@/lib/consultant-client";
import { ConsultantDocumentWorkspace } from "./consultant-document-workspace";
import { ConsultantDocumentOverview } from "./consultant-document-overview";
import { ConsultantDiscountQueue } from "./consultant-discount-queue";
import { ConsultantSkpQueue } from "./consultant-skp-queue";
import { ConsultantLocaleProvider } from "./consultant-language";

const mocks = vi.hoisted(() => ({
  load: vi.fn(), request: vi.fn(), download: vi.fn(), reload: vi.fn(), submitPdf: vi.fn(),
}));
vi.mock("@/lib/api-fetch", () => ({ apiFetch: vi.fn() }));
vi.mock("@/lib/consultant-client", async original => ({
  ...(await original<typeof import("@/lib/consultant-client")>()),
  consultantRequest: mocks.request,
  downloadConsultantFile: mocks.download,
  submitConsultantPdf: mocks.submitPdf,
}));
vi.mock("./consultant-data", async original => ({
  ...(await original<typeof import("./consultant-data")>()),
  useConsultantData: mocks.load,
}));

const id = "0baac001-8210-4e21-b292-cb92d92e8af0";
const proposalId = "c2a49fb8-5f55-45a8-b8c7-826f99f9aed2";
const total = 25_000_000;
const saved = { revision: 1, updatedAt: "2026-12-04T09:00:00Z", stale: false };
const term = { name: "DP", amountIdr: 12_500_000, dueOn: "2026-12-10", basis: "advance" };
const fields = {
  title: "Surat Konfirmasi Pekerjaan – Team Building", number: "BH/SKP/CONTOH", issuedOn: "2026-12-04", issuedPlace: "Jakarta",
  clientName: "Nadia Putri", clientRole: "Manajer SDM", clientCompany: "PT Contoh Karya", clientAddress: "",
  senderName: "Raka Pratama", senderRole: "CEO", senderCaption: "Hormat kami", clientCaption: "Disetujui oleh",
  purchaseOrder: "", paymentInstructions: "", wording: "Kompensasi [[NILAI]]\n[[TERMIN]]",
  terms: [{ ...term, name: "Pelunasan", amountIdr: total, basis: "after_delivery" }],
  items: [],
};

beforeEach(() => {
  vi.resetAllMocks();
  mocks.request.mockResolvedValue(saved);
  mocks.download.mockResolvedValue(undefined);
  mocks.submitPdf.mockResolvedValue(undefined);
});

describe("consultant commercial documents", () => {
  it("saves customized SKP text against the accepted proposal and downloads that revision", async () => {
    mocks.load.mockReturnValue({ reload: mocks.reload, data: {
      kind: "skp", proposalId, proposalRevision: 3, workspaceVersion: 6, skpRevision: null,
      company: fields.clientCompany, total, selectedTerm: 0, availableTerms: [], hasSkp: false, fields, saved: null,
    } });
    render(<ConsultantLocaleProvider initialLocale="id"><ConsultantDocumentWorkspace kind="skp" id={id} /></ConsultantLocaleProvider>);
    const download = screen.getByRole("button", { name: "Unduh PDF draf" });
    expect(download).toBeDisabled();
    const wording = "Nilai pekerjaan [[NILAI]]\nSesuai kesepakatan [[TERMIN]]\nSertakan materi peserta.";
    fireEvent.change(screen.getByRole("textbox", { name: "Edit teks draf" }), { target: { value: wording } });
    fireEvent.change(screen.getByRole("textbox", { name: "Nama bank dan kantor cabang" }), { target: { value: "Bank Contoh" } });
    fireEvent.change(screen.getByRole("textbox", { name: "Nomor rekening" }), { target: { value: "001 2345 6789" } });
    fireEvent.change(screen.getByRole("textbox", { name: "Nama pemilik rekening" }), { target: { value: "PT Contoh Karya" } });
    fireEvent.click(screen.getByRole("button", { name: "Simpan draf" }));
    expect(consultantRequest).toHaveBeenCalledWith(`/api/konsultan/${id}/documents`, expect.objectContaining({
      proposalId, workspaceVersion: 6, kind: "skp", termIndex: 0, fields: expect.objectContaining({
        wording, bankName: "Bank Contoh", bankAccountNumber: "001 2345 6789", bankAccountHolder: "PT Contoh Karya",
      }),
    }));
    await waitFor(() => expect(download).toBeEnabled());
    expect(screen.getByRole("link", { name: "Lihat dokumen per termin" })).toHaveAttribute(
      "href", `/konsultan/clients/${id}?step=documents&focus=documents`,
    );
    fireEvent.click(download);
    expect(downloadConsultantFile).toHaveBeenCalledWith(`/api/konsultan/${id}/documents?kind=skp&format=pdf`, "Draf-SKP.pdf");
    await screen.findByText("PDF draf diunduh.");
  });

  it("loads the selected invoice term and disables saving a mismatched total", () => {
    mocks.load.mockImplementation((url: string) => {
      const selectedTerm = url.includes("term=2") ? 2 : 1;
      return { reload: mocks.reload, data: {
        kind: "invoice", proposalId, proposalRevision: 3, workspaceVersion: 6, skpRevision: 1,
        company: fields.clientCompany, total, selectedTerm, term,
        availableTerms: [{ ...term, index: 1 }, { ...term, index: 2, name: "Pelunasan", basis: "after_delivery" }],
        hasSkp: true, fields: { ...fields, title: "Invoice", bankName: "Bank Contoh",
          bankAccountNumber: "00123456789", bankAccountHolder: "PT Contoh Karya", terms: [], items: [
          { description: "Tagihan dari SKP", quantity: 1, unitPriceIdr: term.amountIdr },
        ] }, saved: null,
      } };
    });
    render(<ConsultantLocaleProvider initialLocale="id"><ConsultantDocumentWorkspace kind="invoice" id={id} /></ConsultantLocaleProvider>);
    expect(screen.getByText("PT Contoh Karya, Bank Contoh no. 00123456789")).toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: "Nomor rekening" })).not.toBeInTheDocument();
    fireEvent.change(screen.getByRole("combobox", { name: "Termin pembayaran" }), { target: { value: "2" } });
    expect(mocks.load).toHaveBeenLastCalledWith(`/api/konsultan/${id}/documents?kind=invoice&term=2`);
    fireEvent.change(screen.getByRole("spinbutton", { name: "Harga satuan (Rp)" }), { target: { value: "10000000" } });
    expect(screen.getByRole("button", { name: "Simpan draf" })).toBeDisabled();
    expect(consultantRequest).not.toHaveBeenCalled();
  });

  it("takes the consultant to deal preparation when the agreement is still missing", () => {
    const onMove = vi.fn();
    mocks.load.mockReturnValue({ reload: mocks.reload });
    render(<ConsultantLocaleProvider initialLocale="id"><ConsultantDocumentOverview
      id={id} from="/konsultan/clients" state="agreement" canHandoff={false} onMove={onMove} />
    </ConsultantLocaleProvider>);
    expect(mocks.load).toHaveBeenCalledWith(null);
    fireEvent.click(screen.getByRole("button", { name: "Buka Kesepakatan" }));
    expect(onMove).toHaveBeenCalledWith({ section: "preparation", target: "preparation" });
  });

  it("shows Invoice for DP, then BAP and Invoice for the post-delivery installment", () => {
    mocks.load.mockReturnValue({ data: { total, skp: saved, terms: [
      { ...term, index: 1, invoice: null, bap: null },
      { ...term, name: "Pelunasan", index: 2, basis: "after_delivery", invoice: saved, bap: { ...saved, stale: true } },
    ] } });
    render(<ConsultantLocaleProvider initialLocale="id"><ConsultantDocumentOverview
      id={id} from="/konsultan/tasks" state="ready" canHandoff onMove={vi.fn()} />
    </ConsultantLocaleProvider>);
    const [advance, settlement] = screen.getAllByRole("listitem");
    expect(within(advance).getAllByRole("link")).toHaveLength(1);
    expect(within(advance).getByRole("link", { name: "Buat draf Invoice" })).toHaveAttribute(
      "href", `/konsultan/clients/${id}/dokumen/invoice?term=1&from=%2Fkonsultan%2Ftasks`,
    );
    expect(within(settlement).getAllByRole("link").map(link => link.textContent)).toEqual(["Tinjau draf BAP", "Buka draf Invoice"]);
    expect(within(settlement).getByRole("link", { name: "Tinjau draf BAP" })).toHaveAttribute(
      "href", `/konsultan/clients/${id}/dokumen/bap?term=2&from=%2Fkonsultan%2Ftasks`,
    );
    expect(within(settlement).getByText("Perlu ditinjau")).toBeInTheDocument();
  });

  it("renders the admin discount queue without a consultant language provider", () => {
    mocks.load.mockReturnValue({ reload: mocks.reload });
    const component = render(<ConsultantDiscountQueue />);
    expect(screen.getByText("Memuat pengajuan diskon…")).toBeInTheDocument();
    mocks.load.mockReturnValue({ reload: mocks.reload, data: { canDecide: false, total: 0, records: [] } });
    component.rerender(<ConsultantDiscountQueue />);
    expect(screen.getByText("Belum ada pengajuan dengan status ini.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Setujui revisi" })).not.toBeInTheDocument();
  });

  it("requires a consultant to confirm the returned SKP before uploading its PDF", async () => {
    const documentId = "c2a49fb8-5f55-45a8-b8c7-826f99f9aed3";
    mocks.load.mockReturnValue({ reload: mocks.reload, data: {
      kind: "skp", proposalId, proposalRevision: 3, workspaceVersion: 6, skpRevision: null,
      company: fields.clientCompany, total, selectedTerm: 0, availableTerms: [], hasSkp: true, fields,
      saved: { ...saved, id: documentId },
      delivery: { available: true, blockedBy: null, issue: {
        sendStatus: "accepted", requestedAt: saved.updatedAt, signedAt: saved.updatedAt,
        sentAt: saved.updatedAt, recipient: "client@example.invalid", returnedAt: null,
      } },
    } });
    render(<ConsultantLocaleProvider initialLocale="id"><ConsultantDocumentWorkspace kind="skp" id={id} /></ConsultantLocaleProvider>);
    expect(screen.queryByRole("button", { name: "Simpan draf" })).not.toBeInTheDocument();
    const file = new File(["%PDF-synthetic"], "skp-klien.pdf", { type: "application/pdf" });
    fireEvent.change(screen.getByLabelText("PDF yang ditandatangani klien"), { target: { files: [file] } });
    const upload = screen.getByRole("button", { name: "Simpan PDF bertanda tangan" });
    expect(upload).toBeDisabled();
    fireEvent.click(screen.getByRole("checkbox", { name: /memeriksa nomor SKP/ }));
    fireEvent.click(upload);
    expect(submitConsultantPdf).toHaveBeenCalledWith(expect.stringContaining(`documentId=${documentId}`), file);
    await screen.findByText("PDF yang dikembalikan klien tersimpan.");
  });

  it("requires confirmation from an authorized admin before signing a specific SKP revision", async () => {
    const row = { lead_id: id, document_id: proposalId, revision: 4, client: "PT Contoh Karya",
      number: "BH/SKP/CONTOH", total, signature_requested_at: saved.updatedAt, signed_at: null, returned_at: null };
    mocks.load.mockReturnValue({ reload: mocks.reload, data: { total: 1, records: [row], signer: "Bilal Dwi Nugraha", canSign: false } });
    const component = render(<ConsultantSkpQueue />);
    expect(screen.queryByRole("button", { name: "Tanda tangani" })).not.toBeInTheDocument();
    mocks.load.mockReturnValue({ reload: mocks.reload, data: { total: 1, records: [row], signer: "Bilal Dwi Nugraha", canSign: true } });
    component.rerender(<ConsultantSkpQueue />);
    fireEvent.click(screen.getByRole("button", { name: "Tanda tangani" }));
    expect(consultantRequest).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Setujui dan tanda tangani" }));
    expect(consultantRequest).toHaveBeenCalledWith("/api/admin/consultants/skp", {
      kind: "skp", termIndex: 0, leadId: id, documentId: proposalId, revision: 4, confirmed: true,
    });
    await screen.findByText("SKP sudah ditandatangani. Konsultan dapat mengirimkannya ke klien.");
  });
});
