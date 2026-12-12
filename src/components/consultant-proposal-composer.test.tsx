import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ConsultantLocaleProvider } from "./consultant-language";
import { ConsultantProposalComposer } from "./consultant-proposal-composer";

vi.mock("@/lib/api-fetch", () => ({ apiFetch: vi.fn() }));

describe("consultant proposal pricing", () => {
  it("requires a total for each selected custom program and each listed add-on", () => {
    const submit = vi.fn((event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      return Object.fromEntries(new FormData(event.currentTarget));
    });
    render(
      <ConsultantLocaleProvider initialLocale="id">
        <ConsultantProposalComposer
          programs={[
            { code: "SS-18", name: "Culture Activation", dailyRateIdr: null, pricingModel: "Harga Kustom", capacity: "Sesuai cakupan" },
            {
              code: "SS-11", name: "Team Building", dailyRateIdr: 25_000_000,
              pricingModel: "Tarif Harian Standar", capacity: "Hingga 30 peserta",
              additionalParticipantRateIdr: 700_000, includedParticipants: 30, halfDayMinimum: true,
            },
          ]}
          defaults={{
            days: 2, participants: 35, venue: "indoor", location: "Jakarta", spiritualOptIn: false,
            baseline: "Koordinasi antardivisi tersendat.", successTarget: "Setiap divisi menyepakati alur koordinasi.",
          }}
          busy={false}
          autoStart={false}
          suggest={vi.fn()}
          onOpenChecklist={vi.fn()}
          onSubmit={submit}
        />
      </ConsultantLocaleProvider>,
    );

    const baseline = screen.getByRole("textbox", { name: "Kondisi awal" });
    const successTarget = screen.getByRole("textbox", { name: "Target keberhasilan" });
    expect(baseline).toHaveValue("Koordinasi antardivisi tersendat.");
    expect(successTarget).toHaveValue("Setiap divisi menyepakati alur koordinasi.");
    fireEvent.change(successTarget, { target: { value: "80% keputusan tercatat dalam 60 hari." } });

    fireEvent.click(screen.getByText("Pilih dari katalog"));
    const search = screen.getByRole("searchbox", { name: "Cari program" });
    fireEvent.change(search, { target: { value: "ss-18" } });
    expect(screen.queryByRole("checkbox", { name: /SS-11/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("checkbox", { name: /SS-18 · Culture Activation/ }));
    fireEvent.change(search, { target: { value: "" } });
    fireEvent.click(screen.getByRole("checkbox", { name: /SS-11 · Team Building/ }));
    const create = screen.getByRole("button", { name: "Buat draf proposal" });
    const fee = screen.getByRole("spinbutton", { name: /Culture Activation.*Harga acuan/ });
    expect(screen.getByText(/5 peserta tambahan × Rp700\.000 per hari/)).toBeInTheDocument();
    expect(create).toBeDisabled();
    fireEvent.change(fee, { target: { value: "0" } });
    expect(create).toBeDisabled();
    fireEvent.change(fee, { target: { value: "42000000" } });
    expect(create).toBeEnabled();

    fireEvent.click(screen.getByRole("button", { name: "Tambah komponen" }));
    expect(create).toBeDisabled();
    fireEvent.change(screen.getByRole("textbox", { name: "Nama komponen 1" }), { target: { value: "Sewa tempat" } });
    fireEvent.change(screen.getByRole("spinbutton", { name: "Total komponen 1 (Rp)" }), { target: { value: "1000000" } });
    fireEvent.click(screen.getByText("Harga negosiasi", { exact: false }));
    const offer = screen.getByRole("spinbutton", { name: "Harga penawaran Team Building (Rp)" });
    fireEvent.change(offer, { target: { value: "45600000" } });
    expect(screen.getByText("Diskon 20%")).toBeInTheDocument();
    fireEvent.change(offer, { target: { value: "43000000" } });
    expect(screen.getByText(/Perlu persetujuan CEO/)).toBeInTheDocument();
    expect(create).toBeEnabled();
    fireEvent.click(create);
    expect(submit.mock.results[0]?.value).toMatchObject({
      "programPrice-SS-18": "42000000", "offerPrice-SS-11": "43000000", additionalAmount: "1000000",
      baseline: "Koordinasi antardivisi tersendat.", successTarget: "80% keputusan tercatat dalam 60 hari.",
    });
    expect(submit.mock.results[0]?.value).not.toHaveProperty("programPrice-SS-11");
  });
});
