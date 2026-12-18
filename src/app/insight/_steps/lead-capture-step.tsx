import { motion } from "framer-motion";
import { ArrowLeft, ArrowRight } from "lucide-react";
import type { FormEventHandler } from "react";
import type { FormData } from "../_types";
import { useLocale } from "@/i18n/use-locale";

interface LeadCaptureStepProps {
  formData: FormData;
  onChange: (data: Partial<FormData>) => void;
  onNext: FormEventHandler<HTMLFormElement>;
  onPrev: () => void;
}

const COPY = {
  id: {
    title: "Profil Organisasi",
    subtitle: "Isi nama dan identitas perusahaan yang akan dicantumkan pada laporan.",
    fields: {
      name: "Nama lengkap",
      role: "Jabatan",
      company: "Nama perusahaan",
      department: "Fungsi / Divisi / Departemen (opsional)",
    },
    placeholders: {
      name: "Contoh: Budi Santoso",
      role: "Contoh: Kepala SDM",
      company: "Nama perusahaan atau instansi",
      department: "Contoh: Sumber Daya Manusia",
    },
    back: "Kembali",
    next: "Lanjut ke Kontak",
  },
  en: {
    title: "Organization Profile",
    subtitle: "Enter the name and organization details to include in your report.",
    fields: {
      name: "Full name",
      role: "Role",
      company: "Company name",
      department: "Function / Division / Department (optional)",
    },
    placeholders: {
      name: "Example: Sarah Johnson",
      role: "Example: Head of HR",
      company: "Company or institution name",
      department: "Example: Human Resources",
    },
    back: "Back",
    next: "Continue to Contact",
  },
};

const FIELDS = [
  { key: "name", required: true, autoComplete: "name" },
  { key: "role", required: true, autoComplete: "organization-title" },
  { key: "company", required: true, autoComplete: "organization" },
  { key: "department", required: false, maxLength: 150 },
] as const;

export function LeadCaptureStep({ formData, onChange, onNext, onPrev }: LeadCaptureStepProps) {
  const copy = COPY[useLocale()];
  return (
    <motion.div
      key="lead"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      className="w-full max-w-2xl px-5 py-8 sm:px-8 sm:py-12"
    >
      <h2 className="text-3xl font-semibold tracking-tight text-[#0B2C6B]">{copy.title}</h2>
      <p className="mb-5 mt-2 text-sm leading-relaxed text-[#42536A]">{copy.subtitle}</p>
      <form onSubmit={onNext} className="rounded-xl border border-[#DCE4EE] bg-white p-5 sm:p-7">
        <div className="grid gap-4 sm:grid-cols-2">
          {FIELDS.map(({ key, ...attributes }) => (
            <div key={key}>
              <label htmlFor={`insight-${key}`} className="mb-1.5 block text-sm font-semibold text-[#142846]">
                {copy.fields[key]}
              </label>
              <input id={`insight-${key}`} {...attributes} value={formData[key]}
                placeholder={copy.placeholders[key]}
                onChange={event => onChange({ [key]: event.target.value })}
                className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-3 text-base text-[#142846] placeholder:text-[#65748A] focus:border-[#0B2C6B] focus:outline-2 focus:outline-offset-1 focus:outline-[#0B2C6B] sm:text-sm" />
            </div>
          ))}
        </div>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <button type="button" onClick={onPrev} className="inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-semibold text-[#0B2C6B] hover:bg-[#EEF3FA]">
            <ArrowLeft size={16} aria-hidden="true" /> {copy.back}
          </button>
          <button type="submit" className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#0B2C6B] px-4 py-2 text-sm font-semibold text-white hover:bg-[#123D88]">
            {copy.next} <ArrowRight size={16} aria-hidden="true" />
          </button>
        </div>
      </form>
    </motion.div>
  );
}
