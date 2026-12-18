import { Mail, Phone, Send } from "lucide-react";
import type { FormData } from "../_types";
import { useLocale } from "@/i18n/use-locale";
import { ReferralField } from "@/components/referral-field";
import { DiagnosisFormStep, inputClass, labelClass } from "./diagnosis-form-step";

interface ContactStepProps {
  formData: FormData;
  onChange: (data: Partial<FormData>) => void;
  onSubmit: (e: React.FormEvent) => void;
  onPrev: () => void;
  isSubmitting: boolean;
  onReferralConsent: (code: string | undefined) => void;
}

const COPY = {
  id: {
    title: "Konfirmasi Kontak",
    subtitle: "Pastikan email dan WhatsApp aktif agar laporan diagnostik dapat dikirim dengan benar.",
    email: "Email Profesional *",
    whatsapp: "WhatsApp Aktif *",
    emailPlaceholder: "email@perusahaan.com",
    whatsappPlaceholder: "0812xxxx",
    back: "Kembali",
    processing: "Memproses Data...",
    submit: "Submit & Selesai",
  },
  en: {
    title: "Contact Confirmation",
    subtitle: "Make sure your email and WhatsApp are active so the diagnostic report can be delivered correctly.",
    email: "Professional Email *",
    whatsapp: "Active WhatsApp *",
    emailPlaceholder: "name@company.com",
    whatsappPlaceholder: "+62 812xxxx",
    back: "Back",
    processing: "Processing Data...",
    submit: "Submit & Finish",
  },
};

export function ContactStep({
  formData,
  onChange,
  onSubmit,
  onPrev,
  isSubmitting,
  onReferralConsent,
}: ContactStepProps) {
  const locale = useLocale();
  const copy = COPY[locale];

  return (
    <DiagnosisFormStep
      title={copy.title}
      subtitle={copy.subtitle}
      onSubmit={onSubmit}
      onBack={onPrev}
      backLabel={copy.back}
      submitLabel={copy.submit}
      submitIcon={Send}
      pendingLabel={isSubmitting ? copy.processing : undefined}
    >
      <div className="space-y-6">
        <div>
          <label htmlFor="insight-email" className={labelClass}>
            <Mail size={14} className="shrink-0 text-[#D9A441]" aria-hidden="true" /> {copy.email}
          </label>
          <input
            id="insight-email"
            required
            type="email"
            autoComplete="email"
            placeholder={copy.emailPlaceholder}
            value={formData.email}
            onChange={(e) => onChange({ email: e.target.value })}
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor="insight-whatsapp" className={labelClass}>
            <Phone size={14} className="shrink-0 text-[#D9A441]" aria-hidden="true" /> {copy.whatsapp}
          </label>
          <input
            id="insight-whatsapp"
            required
            type="tel"
            autoComplete="tel"
            placeholder={copy.whatsappPlaceholder}
            value={formData.whatsapp}
            onChange={(e) => onChange({ whatsapp: e.target.value })}
            className={inputClass}
          />
        </div>
        <ReferralField locale={locale} onConsent={onReferralConsent} disabled={isSubmitting} />
      </div>
    </DiagnosisFormStep>
  );
}
