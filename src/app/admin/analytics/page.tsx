import { AdminAuthGate } from "@/components/admin-auth-gate";
import { AdminShell } from "@/components/admin-shell";
import { SalesAnalytics } from "@/components/sales-analytics";

export default async function AdminAnalyticsPage({ searchParams }: { searchParams: Promise<{ tab?: string; campaignId?: string }> }) {
  const { tab, campaignId } = await searchParams;
  const blast = tab === "email-blast";
  const validCampaign = typeof campaignId === "string" && /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(campaignId);
  return <AdminAuthGate><AdminShell eyebrow="Akuisisi & Penjualan" title="Analitik">
    <SalesAnalytics admin initialView={blast ? "Email Blast" : undefined} initialCampaignId={blast && validCampaign ? campaignId : undefined} />
  </AdminShell></AdminAuthGate>;
}
