import { createRoot } from "react-dom/client";
import { ConsultantLocaleProvider } from "@/components/consultant-language";
import { ConsultantProspects } from "@/components/consultant-prospects";
import { ConsultantBroadcast } from "@/components/consultant-broadcast";
import { SalesAnalytics } from "@/components/sales-analytics";
import "@/app/globals.css";

const screen = new URLSearchParams(window.location.search).get("screen");
createRoot(document.getElementById("root")!).render(
  <ConsultantLocaleProvider initialLocale="id"><main className="min-h-screen bg-slate-50 p-4">
    {screen === "analytics" ? <SalesAnalytics admin /> : screen === "broadcast" ? <ConsultantBroadcast /> : <ConsultantProspects />}
  </main></ConsultantLocaleProvider>,
);
