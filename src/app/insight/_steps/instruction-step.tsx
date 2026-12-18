import { Factory, MapPin, Users } from "lucide-react";
import type { FormEventHandler } from "react";
import { LIKERT_OPTIONS, type FormData } from "../_types";
import { useLocale } from "@/i18n/use-locale";
import { DiagnosisFormStep, inputClass, labelClass } from "./diagnosis-form-step";

const EMPLOYEE_OPTIONS = [
  { value: "< 5", label: "< 5" },
  { value: "5 - 19", label: "5–19" },
  { value: "20 - 99", label: "20–99" },
  { value: "100 - 499", label: "100–499" },
  { value: "500+", label: "500+" },
];

const SCALE_COLORS = {
  1: "bg-red-100 text-red-800",
  2: "bg-orange-100 text-orange-800",
  3: "bg-slate-200 text-slate-800",
  4: "bg-blue-100 text-blue-800",
  5: "bg-emerald-100 text-emerald-800",
};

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

export function InstructionStep({ formData, onChange, onNext, onPrev }: InstructionStepProps) {
  const copy = COPY[useLocale()];
  return (
    <DiagnosisFormStep
      title={copy.profile}
      subtitle={copy.required}
      onSubmit={onNext}
      onBack={onPrev}
      backLabel={copy.back}
      submitLabel={copy.start}
      aside={
        <div className="min-w-0 px-2 sm:px-4 lg:px-0">
          <h1 className="text-3xl font-light leading-tight text-[#0B2C6B] md:text-4xl">{copy.title}</h1>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-[#475569]">{copy.introduction}</p>
          <section aria-labelledby="insight-instructions-title" className="mt-6 max-w-md text-[#334155]">
            <h2 id="insight-instructions-title" className="text-base font-semibold text-[#0B2C6B]">{copy.instructions}</h2>
            <p className="mt-1.5 text-sm leading-relaxed">{copy.rating}</p>
            <ul className="my-3 divide-y divide-[#DCE4EE] border-y border-[#DCE4EE] text-sm">
              {LIKERT_OPTIONS.map(({ value }, index) => (
                <li key={value} className="flex min-w-0 items-center gap-2.5 py-1.5">
                  <strong className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded text-xs ${SCALE_COLORS[value]}`}>
                    {value}
                  </strong>
                  {copy.scale[index]}
                </li>
              ))}
            </ul>
            <p className="text-sm leading-relaxed">{copy.review}</p>
          </section>
        </div>
      }
    >
      <div className="space-y-6">
        <div>
          <label htmlFor="insight-industry" className={labelClass}>
            <Factory size={14} className="shrink-0 text-[#D9A441]" aria-hidden="true" /> {copy.industry}
          </label>
          <input id="insight-industry" required minLength={2} maxLength={200}
            placeholder={copy.industryExample} value={formData.industry}
            onChange={event => onChange({ industry: event.target.value })} className={inputClass} />
        </div>
        <div>
          <label htmlFor="insight-employees" className={labelClass}>
            <Users size={14} className="shrink-0 text-[#D9A441]" aria-hidden="true" /> {copy.employees}
          </label>
          <select id="insight-employees" required value={formData.employees}
            onChange={event => onChange({ employees: event.target.value })} className={inputClass}>
            <option value="" disabled>{copy.selectEmployees}</option>
            {EMPLOYEE_OPTIONS.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="insight-location" className={labelClass}>
            <MapPin size={14} className="shrink-0 text-[#D9A441]" aria-hidden="true" /> {copy.location}
          </label>
          <input id="insight-location" required minLength={2} maxLength={300}
            placeholder={copy.locationExample} value={formData.location}
            onChange={event => onChange({ location: event.target.value })} className={inputClass} />
        </div>
      </div>
    </DiagnosisFormStep>
  );
}
