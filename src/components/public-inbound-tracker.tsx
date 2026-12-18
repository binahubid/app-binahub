"use client";

import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { recordAssessmentEntry } from "@/lib/attribution";

const publicEntries = new Set(["/diagnose", "/insight", "/en/insight", "/insight/individual", "/discovery"]);

export function PublicInboundTracker() {
  const pathname = usePathname();
  const params = useSearchParams().toString();
  useEffect(() => {
    const path = pathname?.replace(/\/$/, "");
    if (path && publicEntries.has(path)) void recordAssessmentEntry(path, params).catch(() => {});
  }, [pathname, params]);
  return null;
}
