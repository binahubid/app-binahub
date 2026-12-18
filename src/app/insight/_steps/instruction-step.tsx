import { motion } from "framer-motion";
import { ArrowLeft, ArrowRight } from "lucide-react";
import type { FormEventHandler } from "react";
import { LIKERT_OPTIONS, type FormData } from "../_types";
import { useLocale } from "@/i18n/use-locale";

const EMPLOYEE_OPTIONS = [
  { value: "< 5", label: "< 5" },
  { value: "5 - 19", label: "5–19" },
  { value: "20 - 99", label: "20–99" },
  { value: "100 - 499", label: "100–499" },
  { value: "500+", label: "500+" },
];

const COPY = {
  id: {
    title: "Diagnosis Tim/Organisasi",
    instructions: "Cara mengisi",
    introduction: "Jawab 49 pernyataan dalam tujuh area pengembangan SDM. Gunakan tim atau unit kerja yang sama dari awal hingga akhir.",
    rating: "Pilih satu nilai untuk setiap pernyataan sesuai kondisi tim saat ini.",
    scale: ["Sangat tidak setuju", "Tidak setuju", "Netral / 50:50", "Setuju", "Sangat setuju"],
    review: "Jawab semua pernyataan. Anda dapat kembali ke bagian sebelumnya untuk meninjau atau mengubah jawaban sebelum mengirim.",
    profile: "Informasi umum organisasi",
    required: "Isi ketiga kolom untuk mulai.",
    industry: "Industri",
    industryExample: "Contoh: Manufaktur",
    employees: "Rentang jumlah karyawan",
    selectEmployees: "Pilih rentang jumlah karyawan",
    location: "Kota atau provinsi tempat tim bekerja",
    locationExample: "Contoh: Bandung atau Jawa Barat",
    identity: "Nama, jabatan, nama perusahaan, dan kontak diisi di akhir untuk keperluan laporan.",
    back: "Kembali",
    start: "Mulai diagnosis",
  },
  en: {
    title: "Team and Organization Diagnostic",
    instructions: "How to complete the form",
    introduction: "Answer 49 statements across seven areas of people development. Use the same team or business unit throughout.",
    rating: "Choose one rating for each statement based on how your team works today.",
    scale: ["Strongly disagree", "Disagree", "Neutral / unsure", "Agree", "Strongly agree"],
    review: "Answer every statement. You can go back to review or change your answers before submitting.",
    profile: "General organization information",
    required: "Fill in all three fields to begin.",
    industry: "Industry",
    industryExample: "Example: Manufacturing",
    employees: "Employee count range",
    selectEmployees: "Select an employee count range",
    location: "City or province where the team works",
    locationExample: "Example: Bandung or West Java",
    identity: "You will enter your name, role, company name, and contact details at the end for your report.",
    back: "Back",
    start: "Start diagnostic",
  },
};

interface InstructionStepProps {
  formData: FormData;
  onChange: (data: Partial<FormData>) => void;
  onNext: FormEventHandler<HTMLFormElement>;
  onPrev: () => void;
}

const inputClass = "w-full rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-3 text-base text-[#142846] placeholder:text-[#65748A] focus:border-[#0B2C6B] focus:outline-2 focus:outline-offset-1 focus:outline-[#0B2C6B] sm:text-sm";
const labelClass = "mb-1.5 block text-sm font-semibold text-[#142846]";

export function InstructionStep({ formData, onChange, onNext, onPrev }: InstructionStepProps) {
  const copy = COPY[useLocale()];
  return (
    <motion.div
      key="instruction"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      className="w-full max-w-5xl px-5 py-8 sm:px-8 sm:py-12"
    >
      <h1 className="mb-5 text-3xl font-semibold leading-tight tracking-tight text-[#0B2C6B] sm:mb-8 sm:text-4xl">
        {copy.title}
      </h1>
      <div className="grid gap-6 md:grid-cols-2 md:items-start lg:gap-10">
        <section aria-labelledby="insight-instructions-title" className="min-w-0">
          <h2 id="insight-instructions-title" className="text-xl font-semibold text-[#0B2C6B]">
            {copy.instructions}
          </h2>
          <p className="mt-2.5 text-sm leading-relaxed text-[#42536A]">{copy.introduction}</p>
          <p className="mt-3 text-sm leading-relaxed text-[#42536A]">{copy.rating}</p>
          <ul className="my-3 divide-y divide-[#DCE4EE] border-y border-[#DCE4EE] text-sm text-[#142846]">
            {LIKERT_OPTIONS.map(({ value }, index) => (
              <li key={value} className="flex items-center gap-3 py-1.5">
                <strong className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded bg-[#E6EDF8] text-xs text-[#0B2C6B]">
                  {value}
                </strong>
                {copy.scale[index]}
              </li>
            ))}
          </ul>
          <p className="text-sm leading-relaxed text-[#42536A]">{copy.review}</p>
        </section>

        <form onSubmit={onNext} aria-labelledby="insight-organization-context-title" className="min-w-0 rounded-xl border border-[#DCE4EE] bg-white p-5 sm:p-7">
          <h2 id="insight-organization-context-title" className="text-xl font-semibold text-[#0B2C6B]">
            {copy.profile}
          </h2>
          <p className="mt-1 text-sm text-[#42536A]">{copy.required}</p>

          <div className="mt-5 space-y-4">
            <div>
              <label htmlFor="insight-industry" className={labelClass}>{copy.industry}</label>
              <input id="insight-industry" required minLength={2} maxLength={200}
                placeholder={copy.industryExample} value={formData.industry}
                onChange={event => onChange({ industry: event.target.value })} className={inputClass} />
            </div>
            <div>
              <label htmlFor="insight-employees" className={labelClass}>{copy.employees}</label>
              <select id="insight-employees" required value={formData.employees}
                onChange={event => onChange({ employees: event.target.value })} className={inputClass}>
                <option value="" disabled>{copy.selectEmployees}</option>
                {EMPLOYEE_OPTIONS.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="insight-location" className={labelClass}>{copy.location}</label>
              <input id="insight-location" required minLength={2} maxLength={300}
                placeholder={copy.locationExample} value={formData.location}
                onChange={event => onChange({ location: event.target.value })} className={inputClass} />
            </div>
          </div>
          <p className="mt-4 text-sm leading-relaxed text-[#42536A]">{copy.identity}</p>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <button type="button" onClick={onPrev} className="inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-semibold text-[#0B2C6B] hover:bg-[#EEF3FA]">
              <ArrowLeft size={16} aria-hidden="true" /> {copy.back}
            </button>
            <button type="submit" className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#0B2C6B] px-4 py-2 text-sm font-semibold text-white hover:bg-[#123D88]">
              {copy.start} <ArrowRight size={16} aria-hidden="true" />
            </button>
          </div>
        </form>
      </div>
    </motion.div>
  );
}
