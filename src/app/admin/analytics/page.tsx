import { AdminAuthGate } from "@/components/admin-auth-gate";
import { AdminShell } from "@/components/admin-shell";
import { SalesAnalytics } from "@/components/sales-analytics";

export default function AdminAnalyticsPage() {
  return <AdminAuthGate><AdminShell eyebrow="Akuisisi & Penjualan" title="Analitik">
    <SalesAnalytics admin />
  </AdminShell></AdminAuthGate>;
}
