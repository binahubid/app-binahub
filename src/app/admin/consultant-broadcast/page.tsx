import { AdminAuthGate } from "@/components/admin-auth-gate";
import { AdminShell } from "@/components/admin-shell";
import { ConsultantBroadcast } from "@/components/consultant-broadcast";

export default function ConsultantBroadcastAdminPage() {
  return <AdminAuthGate><AdminShell eyebrow="Akuisisi & Penjualan" title="Broadcast konsultan">
    <ConsultantBroadcast admin />
  </AdminShell></AdminAuthGate>;
}
