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

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  window.history.replaceState(null, "", "/");
});

it("begins an email blast diagnosis with instructions and general context, then collects identity at the end", async () => {
  search.set("flow", "email-blast");
  search.set("bh_journey", journeyId);
  window.history.replaceState(null, "", "/insight?" + search);
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  const send = vi.fn<(url: string, init: RequestInit) => Promise<Response>>()
    .mockImplementation(async () => new Response(null, { status: 204 }));
  vi.stubGlobal("fetch", send);
  render(<InsightPage />);

  expect(await screen.findByRole("heading", { name: "Cara mengisi" })).toBeVisible();
  expect(screen.getByText(/jawab 49 pernyataan dalam tujuh area/i)).toBeVisible();
  const industry = screen.getByRole("textbox", { name: "Industri" });
  const employees = screen.getByRole("combobox", { name: "Rentang jumlah karyawan" });
  const location = screen.getByRole("textbox", { name: "Kota atau provinsi tempat tim bekerja" });
  const start = screen.getByRole("button", { name: "Mulai diagnosis" });
  fireEvent.click(start);
  expect(industry).toBeVisible();
  expect(screen.queryByRole("textbox", { name: /nama lengkap|nama perusahaan|jabatan/i })).toBeNull();
  expect(screen.queryByRole("heading", { name: "Konfirmasi Kontak" })).toBeNull();

  fireEvent.change(industry, { target: { value: "Manufaktur" } });
  fireEvent.change(employees, { target: { value: "100 - 499" } });
  fireEvent.change(location, { target: { value: "Bandung" } });
  fireEvent.click(start);
  expect(screen.getByRole("button", { name: "Jawab indikator area 1" })).toBeVisible();

  fireEvent.click(screen.getByRole("button", { name: /^kembali$/i }));
  expect(screen.getByRole("textbox", { name: "Industri" })).toHaveValue("Manufaktur");
  expect(screen.getByRole("combobox", { name: "Rentang jumlah karyawan" })).toHaveValue("100 - 499");
  expect(screen.getByRole("textbox", { name: "Kota atau provinsi tempat tim bekerja" })).toHaveValue("Bandung");
  fireEvent.click(screen.getByRole("button", { name: "Mulai diagnosis" }));
  for (let area = 1; area <= 7; area++) {
    fireEvent.click(screen.getByRole("button", { name: `Jawab indikator area ${area}` }));
    fireEvent.click(screen.getByRole("button", { name: area === 7 ? /lanjut ke penutup/i : /halaman berikutnya/i }));
  }
  fireEvent.click(screen.getByRole("button", { name: "Selesai konteks" }));
  expect(screen.getByRole("heading", { name: "Profil Organisasi" })).toBeVisible();
  expect(screen.queryByRole("textbox", { name: "Industri" })).toBeNull();
  fireEvent.change(screen.getByRole("textbox", { name: "Nama lengkap" }), { target: { value: "Nama Penguji" } });
  fireEvent.change(screen.getByRole("textbox", { name: "Jabatan" }), { target: { value: "Kepala SDM" } });
  fireEvent.change(screen.getByRole("textbox", { name: "Nama perusahaan" }), { target: { value: "Perusahaan Contoh" } });
  fireEvent.click(screen.getByRole("button", { name: "Lanjut ke Kontak" }));
  expect(screen.getByRole("form", { name: "Konfirmasi Kontak" })).toBeVisible();
  expect(screen.getByRole("textbox", { name: /email profesional/i })).toBeRequired();
  expect(screen.getByRole("textbox", { name: /whatsapp aktif/i })).toBeRequired();
  expect(screen.getByRole("textbox", { name: /kode referral/i })).not.toBeRequired();

  const progress = () => send.mock.calls
    .filter(([url]) => url === "/api/acquisition/assessment-progress")
    .map(([, options]) => JSON.parse(options.body as string));
  await waitFor(() => expect(progress()).toContainEqual({ journeyId, stage: "contact", answered: 49 }));
  expect(progress()).toContainEqual({ journeyId, stage: "questions", answered: 7 });
  expect(progress().every(body => Object.keys(body).length === 3)).toBe(true);
});
