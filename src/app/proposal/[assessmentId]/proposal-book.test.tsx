import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { ProposalBook, type ProposalView } from "./proposal-book";

vi.mock("framer-motion", () => ({
  AnimatePresence: ({ children }: { children: ReactNode }) => children,
  useReducedMotion: () => true,
  motion: { article: ({ children, className, "aria-label": label }: { children: ReactNode; className: string; "aria-label": string }) => <article className={className} aria-label={label}>{children}</article> },
}));
afterEach(cleanup);
const view: ProposalView = { company: "Aurora", contactName: "Nadia", challenge: "Koordinasi tim", issuedAt: "2026-10-05T03:00:00Z", locale: "id", proposal: {
  documentKind: "commercial", proposalType: "standard", proposedProgram: "Pengembangan tim",
  opening: "Proposal Standar untuk kebutuhan tim.", scope: ["Komunikasi tim"], timeline: "Durasi katalog: 1 hari.",
  investmentNote: "Harga dasar katalog: Rp 25.000.000 untuk 1 hari pelaksanaan.",
} };

describe("client proposal book", () => {
  it.each(["standard", "custom"] as const)("does not reveal the %s classification", (proposalType) => {
    render(<ProposalBook view={{ ...view, proposal: { ...view.proposal, proposalType } }} downloadUrl="#test" />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Proposal Solusi");
    expect(document.body.textContent).not.toMatch(/proposal standar|proposal custom/i);
  });
  it("omits the legacy investment page and amount", () => {
    render(<ProposalBook view={view} downloadUrl="#test" />);
    expect(screen.queryByRole("button", { name: /^Investasi/ })).not.toBeInTheDocument();
    expect(screen.queryByText(/25\.000\.000/)).not.toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/katalog|harga dasar|snapshot/i);
  });
  it("uses program scope rather than catalog terminology", () => {
    render(<ProposalBook view={view} downloadUrl="#test" />);
    fireEvent.click(screen.getByRole("button", { name: "Pelaksanaan, 4 / 5" }));
    expect(screen.getByRole("heading", { name: "Cakupan awal" })).toBeInTheDocument();
    expect(document.body.textContent).toContain("Durasi program: 1 hari.");
    expect(document.body.textContent).not.toMatch(/katalog|standar/i);
  });
  it("keeps the English title neutral", () => {
    render(<ProposalBook view={{ ...view, locale: "en" }} downloadUrl="#test" />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Solution Proposal");
  });
  it("shows program benefits and a discussion action without prices", () => {
    const consultationUrl = "https://cal.com/binahub/konsultasi";
    render(<ProposalBook view={{
      ...view,
      proposal: {
        documentKind: "preliminary", consultationUrl,
        selectedSolutions: [
          { code: "SS-12", name: "Trust", focus: "Kolaborasi", estimateIdr: 25_000_000, estimateDays: 1 },
          { code: "SS-32", name: "Development Planning", focus: "Rencana belajar", benefits: ["Rencana pengembangan 90 hari"], estimateIdr: null },
        ],
      },
    }} downloadUrl="#test" />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Proposal Indikatif");
    expect(screen.queryByRole("link", { name: "Unduh PDF" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Investasi/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Solusi, 3 / 5" }));
    expect(screen.queryByText(/25\.000\.000/)).not.toBeInTheDocument();
    expect(screen.getByText("Rencana pengembangan 90 hari")).toBeInTheDocument();
    for (const link of screen.getAllByRole("link", { name: "Diskusikan program ini" })) expect(link).toHaveAttribute("href", consultationUrl);
    fireEvent.click(screen.getByRole("button", { name: "Langkah berikutnya, 5 / 5" }));
    expect(screen.getByRole("button", { name: "Halaman berikutnya" })).toBeDisabled();
  });
  it("shows official unit rates without a total in the indicative web proposal", () => {
    render(<ProposalBook view={{
      ...view,
      proposal: { ...view.proposal, documentKind: "preliminary" },
      indicativeRates: [{ code: "SS-11", name: "Team Building", duration: "1 hari", pricing: { dailyRateIdr: 25_000_000, includedParticipants: 30, additionalParticipantRateIdr: 700_000 } }],
    }} downloadUrl="#test" />);
    fireEvent.click(screen.getByRole("button", { name: "Rincian Harga Indikatif, 5 / 6" }));
    expect(screen.getByText(/25\.000\.000 per hari/)).toBeInTheDocument();
    expect(screen.getByText(/700\.000 per peserta tambahan/)).toBeInTheDocument();
    expect(screen.queryByText(/total sebelum pajak/i)).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Unduh PDF" })).not.toBeInTheDocument();
  });
});
