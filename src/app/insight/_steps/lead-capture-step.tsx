import { BriefcaseBusiness, Building2, Network, User } from "lucide-react";
import type { FormEventHandler } from "react";
import type { FormData } from "../_types";
import { useLocale } from "@/i18n/use-locale";
import { DiagnosisFormStep, inputClass, labelClass } from "./diagnosis-form-step";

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
  { key: "name", icon: User, required: true, autoComplete: "name" },
  { key: "role", icon: BriefcaseBusiness, required: true, autoComplete: "organization-title" },
  { key: "company", icon: Building2, required: true, autoComplete: "organization" },
  { key: "department", icon: Network, required: false, maxLength: 150 },
] as const;

export function LeadCaptureStep({ formData, onChange, onNext, onPrev }: LeadCaptureStepProps) {
  const copy = COPY[useLocale()];
  return (
    <DiagnosisFormStep
      title={copy.title}
      subtitle={copy.subtitle}
      onSubmit={onNext}
      onBack={onPrev}
      backLabel={copy.back}
      submitLabel={copy.next}
    >
      <div className="space-y-6">
        {FIELDS.map(({ key, icon: Icon, ...attributes }) => (
          <div key={key}>
            <label htmlFor={`insight-${key}`} className={labelClass}>
              <Icon size={14} className="shrink-0 text-[#D9A441]" aria-hidden="true" />
              <span>{copy.fields[key]}{attributes.required && <span aria-hidden="true"> *</span>}</span>
            </label>
            <input id={`insight-${key}`} {...attributes} value={formData[key]}
              placeholder={copy.placeholders[key]}
              onChange={event => onChange({ [key]: event.target.value })} className={inputClass} />
          </div>
        ))}
      </div>
    </DiagnosisFormStep>
  );
}
