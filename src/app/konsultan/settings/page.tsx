"use client";

import { ConsultantHeading } from "@/components/consultant-overview";
import { useConsultantLocale } from "@/components/consultant-language";
import { WorkGuidePreference } from "@/components/work-guide";

export default function ConsultantSettingsPage() {
  const { t } = useConsultantLocale();
  return (
    <>
      <ConsultantHeading title={t("Pengaturan")} />
      <WorkGuidePreference translate={t} />
    </>
  );
}
