"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, ContactRound, Mail } from "lucide-react";
import { useConsultantLocale } from "./consultant-language";

const pages = [
  { path: "/konsultan/prospects", label: "Prospek Saya", en: "My prospects", icon: ContactRound },
  { path: "/konsultan/broadcast", label: "Kampanye email", en: "Email campaigns", icon: Mail },
  { path: "/konsultan/analytics", label: "Analitik", en: "Analytics", icon: BarChart3 },
];

export function ConsultantGrowthNav() {
  const path = usePathname();
  const { locale } = useConsultantLocale();
  return <nav aria-label={locale === "en" ? "Sales workspace" : "Ruang penjualan"} className="mb-6 flex flex-wrap gap-2">
    {pages.map(({ path: href, label, en, icon: Icon }) => <Link href={href} key={href} aria-current={href === path ? "page" : undefined}
      className={`inline-flex min-h-11 items-center gap-2 rounded-md border px-3 text-sm font-semibold ${href === path ? "border-[#0b2c6b] bg-[#0b2c6b] text-white" : "border-slate-300 bg-white text-[#0b2c6b] hover:bg-blue-50"}`}>
      <Icon size={17} aria-hidden="true" />{locale === "en" ? en : label}
    </Link>)}
  </nav>;
}
