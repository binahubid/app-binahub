"use client";

import { useEffect, useId, useState } from "react";
import { ArrowUpRight, Check } from "lucide-react";
import { applyReferral, getReferral, referralBookingHref, type ReferralContext } from "@/lib/referral-client";

const copy = {
  id: {
    code: "Kode referral (opsional)",
    apply: "Gunakan kode",
    checking: "Memeriksa kode…",
    recorded: "Referral tercatat",
    invalid: "Kode ini belum bisa digunakan. Periksa kembali atau lanjutkan pengisian.",
    unavailable: "Kode belum dapat diperiksa. Coba lagi atau lanjutkan pengisian.",
    meeting: "Jadwalkan konsultasi",
  },
  en: {
    code: "Referral code (optional)",
    apply: "Apply code",
    checking: "Checking code…",
    recorded: "Referral recorded",
    invalid: "This code is unavailable. Check the code or continue with the form.",
    unavailable: "We could not check the code. Try again or continue with the form.",
    meeting: "Schedule a consultation",
  },
};

export function ReferralField({ locale = "id", onConsent, disabled, booking }: {
  locale?: "id" | "en";
  onConsent: (code: string | undefined) => void;
  disabled?: boolean;
  booking?: boolean;
}) {
  const t = copy[locale];
  const id = useId();
  const [context, setContext] = useState<ReferralContext | null>(null);
  const [bookingAvailable, setBookingAvailable] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<"invalid" | "unavailable">();

  useEffect(() => {
    let alive = true;
    void getReferral().then(({ data }) => {
      if (!alive || !data) return;
      if (data.context) setContext(data.context);
      onConsent(data.context?.code);
      setBookingAvailable(data.bookingAvailable);
    });
    return () => { alive = false; };
  }, [onConsent]);

  async function apply() {
    if (busy || disabled || context || !code.trim()) return;
    setBusy(true);
    setError(undefined);
    const result = await applyReferral(code, "manual");
    if (result.data) {
      setContext(result.data.context);
      onConsent(result.data.context?.code);
      setBookingAvailable(result.data.bookingAvailable);
    } else {
      setError(result.error);
    }
    setBusy(false);
  }

  return (
    <div className="space-y-2 text-sm text-slate-700">
      <label htmlFor={id} className="block font-semibold text-[#0B2C6B]">{t.code}</label>
      <div className="flex flex-wrap items-center gap-2" aria-busy={busy}>
        <input id={id} type="text" maxLength={13} autoComplete="off" spellCheck={false}
          placeholder="BH-XXXXXXXXXX" value={context?.code ?? code} readOnly={busy || Boolean(context)} disabled={disabled}
          aria-invalid={!context && error === "invalid"}
          aria-describedby={context ? id + "-recorded" : error ? id + "-error" : undefined}
          onChange={(e) => { setCode(e.target.value.toUpperCase()); setError(undefined); }}
          onBlur={() => { if (!error) void apply(); }}
          onKeyDown={(e) => { if (e.key === "Enter" && code.trim() && !context) { e.preventDefault(); void apply(); } }}
          className="min-h-11 min-w-0 flex-[1_1_9rem] rounded-lg border border-slate-300 bg-white px-3 text-base text-slate-900 read-only:bg-slate-50" />
        {context ? <span id={id + "-recorded"} className="inline-flex items-center gap-1.5 font-semibold text-[#0B2C6B]" role="status">
          <Check size={16} aria-hidden="true" />{t.recorded}
        </span> : <button type="button" onClick={() => { void apply(); }} disabled={!code.trim() || busy || disabled}
          className="min-h-11 rounded-lg border border-slate-300 bg-white px-3 font-semibold text-[#0B2C6B] disabled:opacity-50">
          {busy ? t.checking : t.apply}
        </button>}
      </div>
      {!context && error && <p id={id + "-error"} role="alert" className="text-red-800">{t[error]}</p>}
      {booking && bookingAvailable && !disabled && <a href={referralBookingHref()}
        className="inline-flex min-h-9 items-center gap-1.5 font-semibold text-[#0B2C6B] hover:underline">
        {t.meeting}<ArrowUpRight size={15} aria-hidden="true" />
      </a>}
    </div>
  );
}
