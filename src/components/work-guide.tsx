"use client";

import { createContext, useContext, useId, useSyncExternalStore, type ReactNode } from "react";

export const WorkGuideAccount = createContext<string | null>(null);
type Scope = "admin" | "consultant";

const preferenceEvent = "binahub:work-guide";
const temporarilySkipped = new Set<string>();
const fallbackPreferences = new Map<string, boolean>();
const preferenceKey = (account: string) => `binahub.workGuide.${account}`;
const skipKey = (account: string, scope: Scope) => `${account}:${scope}`;

function subscribe(callback: () => void) {
  window.addEventListener(preferenceEvent, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(preferenceEvent, callback);
    window.removeEventListener("storage", callback);
  };
}

function enabled(account: string) {
  const fallback = fallbackPreferences.get(account);
  if (fallback !== undefined) return fallback;
  try {
    return window.localStorage.getItem(preferenceKey(account)) !== "off";
  } catch {
    return true;
  }
}

function notify() {
  window.dispatchEvent(new Event(preferenceEvent));
}

const serverSnapshot = () => false;
const plain = (text: string) => text;

export function WorkGuideHint({
  scope, children, skipLabel = "Lewati", label = "Panduan kerja", fallback = null, className = "", dark = false,
}: {
  scope: Scope;
  children: ReactNode;
  skipLabel?: string;
  label?: string;
  fallback?: ReactNode;
  className?: string;
  dark?: boolean;
}) {
  const account = useContext(WorkGuideAccount);
  const visible = useSyncExternalStore(subscribe, () => Boolean(account
    && enabled(account) && !temporarilySkipped.has(skipKey(account, scope))), serverSnapshot);
  if (!visible || !account) return fallback;

  return (
    <aside aria-label={label} data-work-guide className={`flex items-start gap-x-3 gap-y-1 rounded-md border px-3 py-1 text-sm leading-5 ${dark
      ? "border-white/35 bg-white/10 text-white" : "border-[#c1d0e4] bg-[#f4f7fc] text-[#263c5e]"} ${className}`}>
      <span className="min-w-0 flex-1 self-center py-1 [overflow-wrap:anywhere]">{children}</span>
      <button type="button" className="min-h-10 shrink-0 rounded px-1.5 text-xs font-semibold underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-current"
        onClick={() => { temporarilySkipped.add(skipKey(account, scope)); notify(); }}>
        {skipLabel}
      </button>
    </aside>
  );
}

export function WorkGuidePreference({ translate = plain }: { translate?: (text: string) => string }) {
  const account = useContext(WorkGuideAccount);
  const labelId = useId();
  const descriptionId = useId();
  const checked = useSyncExternalStore(subscribe, () => Boolean(account && enabled(account)), serverSnapshot);
  if (!account) return null;

  return (
    <label className="flex min-h-11 max-w-2xl cursor-pointer items-start gap-3 rounded-lg border border-[#cbd9ed] bg-white p-4">
      <input type="checkbox" role="switch" aria-labelledby={labelId} aria-describedby={descriptionId} checked={checked} className="mt-0.5 h-5 w-5 shrink-0 accent-[#0b2c6b]"
        onChange={event => {
          const value = event.target.checked;
          try {
            window.localStorage.setItem(preferenceKey(account), value ? "on" : "off");
            fallbackPreferences.delete(account);
          } catch {
            fallbackPreferences.set(account, value);
          }
          if (value) {
            temporarilySkipped.delete(skipKey(account, "admin"));
            temporarilySkipped.delete(skipKey(account, "consultant"));
          }
          notify();
        }} />
      <span className="min-w-0">
        <strong id={labelId} className="block text-sm font-semibold text-[#0b2c6b]">{translate("Tampilkan panduan kerja")}</strong>
        <span id={descriptionId} className="mt-0.5 block text-sm leading-5 text-[#405473]">{translate("Tampilkan petunjuk langkah berikutnya untuk akun ini di browser ini.")}</span>
      </span>
    </label>
  );
}
