import { motion } from "framer-motion";
import { ArrowLeft, ArrowRight, type LucideIcon } from "lucide-react";
import { useId, type FormEventHandler, type ReactNode } from "react";

export const inputClass =
  "w-full min-w-0 rounded-[12px] border border-black/10 bg-black/[0.02] px-5 py-4 text-base font-medium text-[#0B2C6B] placeholder:text-[#64748B] transition-colors focus:border-[#0B2C6B] focus:bg-white focus:outline-2 focus:outline-offset-1 focus:outline-[#0B2C6B]";
export const labelClass =
  "mb-2.5 flex items-center gap-2 text-[10px] font-medium uppercase tracking-widest text-[#0B2C6B]/80";

interface DiagnosisFormStepProps {
  title: string;
  subtitle: string;
  aside?: ReactNode;
  backLabel: string;
  submitLabel: string;
  submitIcon?: LucideIcon;
  pendingLabel?: string;
  onBack: () => void;
  onSubmit: FormEventHandler<HTMLFormElement>;
  children: ReactNode;
}

export function DiagnosisFormStep({
  title,
  subtitle,
  aside,
  backLabel,
  submitLabel,
  submitIcon: SubmitIcon = ArrowRight,
  pendingLabel,
  onBack,
  onSubmit,
  children,
}: DiagnosisFormStepProps) {
  const titleId = useId();
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      className={`w-full px-4 py-8 md:py-12 ${aside ? "grid max-w-5xl gap-6 lg:grid-cols-2 lg:items-start lg:gap-10" : "max-w-2xl"}`}
    >
      {aside}
      <form
        aria-labelledby={titleId}
        onSubmit={onSubmit}
        className="rounded-[16px] border border-black/[0.04] bg-white p-6 text-left shadow-[0_18px_54px_-44px_rgba(11,44,107,0.34)] sm:p-8 md:p-12"
      >
        <div className="mb-7 text-center md:mb-9">
          <h2 id={titleId} className="text-3xl font-light leading-tight text-[#0B2C6B] md:text-4xl">
            {title}
          </h2>
          <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-[#475569] md:mt-4">
            {subtitle}
          </p>
        </div>

        {children}

        <div className="mt-7 flex flex-col gap-3 border-t border-black/[0.05] pt-5 sm:flex-row md:mt-9 md:gap-4 md:pt-6">
          <button
            type="button"
            onClick={onBack}
            className="flex min-h-14 w-full flex-1 items-center justify-center gap-2 rounded-[12px] border border-[#0B2C6B]/10 bg-white px-4 text-sm font-bold uppercase tracking-wide text-[#0B2C6B]/80 transition-colors hover:bg-black/[0.03] hover:text-[#0B2C6B] sm:text-[11px] sm:tracking-widest"
          >
            <ArrowLeft size={16} aria-hidden="true" /> {backLabel}
          </button>
          <button
            type="submit"
            disabled={Boolean(pendingLabel)}
            className="flex min-h-14 w-full flex-[2] items-center justify-center gap-3 rounded-[12px] bg-[#0B2C6B] px-4 text-sm font-bold uppercase tracking-wide text-white shadow-lg shadow-[#0B2C6B]/10 transition-colors hover:bg-black disabled:opacity-70 sm:text-[11px] sm:tracking-widest"
          >
            {pendingLabel || submitLabel}
            {pendingLabel
              ? <span aria-hidden="true" className="h-4 w-4 animate-spin rounded-full border-2 border-white/20 border-t-white" />
              : <SubmitIcon size={16} aria-hidden="true" />}
          </button>
        </div>
      </form>
    </motion.div>
  );
}
