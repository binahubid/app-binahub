import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { SalesAnalytics } from "./sales-analytics";

const request = vi.hoisted(() => vi.fn());
vi.mock("@/lib/consultant-client", () => ({ consultantRequest: request, stageLabels: {} }));
vi.mock("./consultant-growth-nav", () => ({ ConsultantGrowthNav: () => null }));

it("uses the Outbound engagement data for charts and campaign steps in admin analytics", async () => {
  const counts = {
    accepted: 20, delivered: 18, opened: 4, clicked: 6, resendClicked: 2, websiteClicked: 5,
    bounced: 2, complained: 0, delayed: 0, failed: 0, suppressed: 0, blocked: 0, pending: 0, uncertain: 0, deliveryIssues: 0,
  };
  request.mockImplementation(async (path: string) => {
    if (!path.includes("/email/analytics?")) return { current: null };
    const query = new URL(path, "https://app.example.invalid").searchParams;
    const consultant = query.get("sender") === "consultant";
    const row = {
      ...counts, campaignId: consultant ? "follow-up" : "outbound",
      campaignName: consultant ? "Kampanye konsultan" : "Apollo Manual",
      sender: consultant ? "consultant" : "binahub", step: Number(query.get("step") ?? 0),
    };
    return { totals: counts, daily: [{ day: "2026-12-18", ...counts }], campaigns: [row], asOf: "2026-12-18T04:00:00Z" };
  });
  render(<SalesAnalytics admin />);

  fireEvent.click(screen.getByRole("button", { name: /^Email$/ }));
  const row = await screen.findByRole("row", { name: /Apollo Manual/ });
  expect(within(row).getByText("20,00%")).toBeVisible();
  expect(within(row).getByText("30,00%")).toBeVisible();
  const clickChart = screen.getByRole("heading", { name: "Click Rate" }).closest("article")!;
  expect(within(clickChart).getByText("30,00%")).toBeVisible();
  expect(screen.getByRole("button", { name: "Unduh CSV" })).toBeEnabled();
  expect(request.mock.calls.some(([path]) => path.endsWith("days=30&sender=all"))).toBe(true);

  fireEvent.change(screen.getByLabelText("Periode (WIB)"), { target: { value: "7" } });
  fireEvent.change(screen.getByLabelText("Pengirim"), { target: { value: "consultant" } });
  fireEvent.change(screen.getByLabelText("Langkah"), { target: { value: "2" } });
  expect(await screen.findByRole("row", { name: /Kampanye konsultan.*Follow-up 2/ })).toBeVisible();
  expect(screen.queryByRole("row", { name: /Apollo Manual/ })).toBeNull();
  expect(request.mock.calls.some(([path]) => path.endsWith("days=7&sender=consultant&step=2"))).toBe(true);
});
