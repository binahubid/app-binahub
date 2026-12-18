import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, expect, it, vi } from "vitest";
import InsightPage from "./page";

const journeyId = "8f983cf3-6bd2-4899-99d8-fe3b5e8c04d8";
const search = vi.hoisted(() => new URLSearchParams());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }), useSearchParams: () => search }));
vi.mock("@/i18n/use-locale", () => ({ useLocale: () => "id" }));
vi.mock("framer-motion", () => ({
  AnimatePresence: ({ children }: { children: ReactNode }) => <>{children}</>,
  motion: { div: ({ children }: { children: ReactNode }) => <div>{children}</div> },
}));
vi.mock("./_steps/instruction-step", () => ({ InstructionStep: () => <h2>Instruksi diagnosis</h2> }));
vi.mock("./_steps/questions-step", async () => {
  const { QUESTIONS } = await import("./questions");
  return { QuestionsStep: ({ step, onAnswer }: { step: number; onAnswer: (id: number, value: number) => void }) =>
    <button type="button" onClick={() => QUESTIONS.slice((step - 2) * 7, (step - 1) * 7).forEach(question => onAnswer(question.id, 3))}>
      Jawab indikator area {step - 1}
    </button> };
});
vi.mock("./_steps/open-questions-step", () => ({
  OpenQuestionsStep: ({ onNext }: { onNext: React.FormEventHandler<HTMLFormElement> }) =>
    <form onSubmit={onNext}><button type="submit">Selesai konteks</button></form>,
}));
vi.mock("./_steps/lead-capture-step", () => ({
  LeadCaptureStep: ({ onNext }: { onNext: React.FormEventHandler<HTMLFormElement> }) =>
    <form onSubmit={onNext}><h2>Profil Organisasi</h2><button type="submit">Selesai profil</button></form>,
}));
vi.mock("./_steps/contact-step", () => ({ ContactStep: () => <h2>Konfirmasi Kontak</h2> }));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  window.history.replaceState(null, "", "/");
});

it("starts the email blast questionnaire at area 1, requests the organization and contact last, and tracks counts only", async () => {
  search.set("flow", "email-blast");
  search.set("bh_journey", journeyId);
  window.history.replaceState(null, "", "/insight?" + search);
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  const send = vi.fn<(url: string, init: RequestInit) => Promise<Response>>()
    .mockImplementation(async () => new Response(null, { status: 204 }));
  vi.stubGlobal("fetch", send);
  render(<InsightPage />);

  expect(await screen.findByRole("button", { name: "Jawab indikator area 1" })).toBeVisible();
  expect(screen.queryByRole("heading", { name: "Profil Organisasi" })).toBeNull();
  expect(screen.queryByRole("heading", { name: "Instruksi diagnosis" })).toBeNull();
  for (let area = 1; area <= 7; area++) {
    fireEvent.click(screen.getByRole("button", { name: `Jawab indikator area ${area}` }));
    fireEvent.click(screen.getByRole("button", { name: area === 7 ? /lanjut ke penutup/i : /halaman berikutnya/i }));
  }
  fireEvent.click(screen.getByRole("button", { name: "Selesai konteks" }));
  expect(screen.getByRole("heading", { name: "Profil Organisasi" })).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Selesai profil" }));
  expect(screen.getByRole("heading", { name: "Konfirmasi Kontak" })).toBeVisible();

  const progress = () => send.mock.calls
    .filter(([url]) => url === "/api/acquisition/assessment-progress")
    .map(([, options]) => JSON.parse(options.body as string));
  await waitFor(() => expect(progress()).toContainEqual({ journeyId, stage: "contact", answered: 49 }));
  expect(progress()).toContainEqual({ journeyId, stage: "questions", answered: 7 });
  expect(progress().every(body => Object.keys(body).length === 3)).toBe(true);
});
