import { fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import type { DeliveryPreparation, Proposal } from "@/lib/consultant-client";
import { ConsultantLocaleProvider } from "./consultant-language";
import { DeliveryPreparationForm, type AgreementTab } from "./consultant-delivery-preparation";

const proposal: Proposal = {
  id: "00000000-0000-4000-8000-000000000003", status: "sent", created_at: "2026-12-04",
  revision: 1, checklist_revision: 1,
  snapshot: {
    total: 25_000_000, priceNote: "", days: 1, participants: 30, venue: "offline", location: "Jakarta",
    scopeNote: "Pelatihan Team Building", programs: [],
    summary: { situation: "", problem: "", impact: "", outcome: "" },
  },
};

function Agreement({ onSave }: { onSave: (value: DeliveryPreparation) => void }) {
  const [active, setActive] = useState<AgreementTab>("stages");
  const [dirty, setDirty] = useState(false);
  return <ConsultantLocaleProvider initialLocale="id">
    <DeliveryPreparationForm proposal={proposal} editable busy={false} dirty={dirty}
      activeTab={active} onTab={setActive} onDirty={setDirty} onSave={onSave} />
  </ConsultantLocaleProvider>;
}

describe("opportunity agreement tabs", () => {
  it("keeps edits across tabs and saves the whole confirmed agreement", () => {
    const save = vi.fn();
    render(<Agreement onSave={save} />);
    const stages = screen.getByRole("tab", { name: "Tahapan" });
    const schedule = screen.getByRole("tab", { name: "Jadwal" });
    const confirmation = screen.getByRole("tab", { name: "Konfirmasi" });
    expect(screen.getAllByRole("tabpanel")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Tambah tahap atau pertemuan" }));
    fireEvent.change(screen.getByLabelText("Nama tahap 1"), { target: { value: "Finalisasi ruang lingkup" } });
    fireEvent.keyDown(stages, { key: "ArrowRight" });
    expect(schedule).toHaveFocus();
    const schedulePanel = screen.getByRole("tabpanel", { name: "Jadwal" });
    fireEvent.change(within(schedulePanel).getByLabelText("Tanggal mulai pelaksanaan"), { target: { value: "2027-01-14" } });
    fireEvent.click(confirmation);
    const confirmPanel = screen.getByRole("tabpanel", { name: "Konfirmasi" });
    const checkbox = within(confirmPanel).getByRole("checkbox", { name: /Klien sudah menyetujui/ });
    expect(checkbox).toBeDisabled();
    fireEvent.change(within(confirmPanel).getByLabelText("PIC klien"), { target: { value: "Nadia Putri" } });
    fireEvent.click(checkbox);
    fireEvent.click(screen.getByRole("button", { name: "Simpan kesepakatan" }));
    expect(save).toHaveBeenCalledWith(expect.objectContaining({
      proposalId: proposal.id, startDate: "2027-01-14", endDate: "2027-01-14", pic: "Nadia Putri", confirmed: true,
      steps: [expect.objectContaining({ title: "Finalisasi ruang lingkup" })],
    }));
    expect(screen.getByRole("tab", { name: "Konfirmasi" })).toHaveAttribute("aria-selected", "true");
  });

  it("returns to the tab containing an incomplete stage when saving", () => {
    const save = vi.fn();
    render(<Agreement onSave={save} />);
    fireEvent.click(screen.getByRole("button", { name: "Tambah tahap atau pertemuan" }));
    fireEvent.click(screen.getByRole("tab", { name: "Konfirmasi" }));
    fireEvent.click(screen.getByRole("button", { name: "Simpan kesepakatan" }));
    expect(save).not.toHaveBeenCalled();
    expect(screen.getByRole("tabpanel", { name: "Tahapan" })).toBeVisible();
    expect(screen.getByRole("alert")).toHaveTextContent("Isi nama tahap 1 sebelum menyimpan.");
  });
});
