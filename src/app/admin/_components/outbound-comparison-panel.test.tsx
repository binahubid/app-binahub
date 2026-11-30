import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { OutboundComparisonPanel } from "./outbound-comparison-panel";

afterEach(cleanup);

it("pairs two campaigns and displays overlap without sending email", async () => {
  const campaigns = [
    { id: "apollo", name: "Daftar Apollo", channel: "email", status: "approved" },
    { id: "sellbird", name: "Daftar SellBird", channel: "email", status: "approved" },
  ];
  const initial = { comparisons: [], selectedId: null, usedCampaignIds: [], summary: null };
  const next = {
    comparisons: [{ id: "pilot", name: "Pilot supervisor" }], selectedId: "pilot",
    usedCampaignIds: ["apollo", "sellbird"], summary: {
      sharedCount: 1, sharedSent: 0, sharedPositive: 0, sharedMeetings: 0,
      sharedAddresses: [{ email: "shared@example.invalid", queuedFrom: null }],
      groups: campaigns.map((campaign) => ({
        campaignId: campaign.id, label: campaign.id, campaignName: campaign.name,
        imported: 2, approved: 1, sent: 0, positive: 0, meetings: 0,
        researchMinutes: null, costIdr: null,
      })),
      recipients: [],
    },
  };
  const action = vi.fn(async (url: string, init?: RequestInit) => init?.method === "POST"
    ? { id: "pilot" } : url.endsWith("?id=pilot") ? next : initial);
  render(<OutboundComparisonPanel campaigns={campaigns} onAction={action} />);
  expect(action).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: /Bandingkan sumber prospek/ }));
  fireEvent.click(await screen.findByRole("button", { name: "Buat perbandingan" }));
  fireEvent.change(screen.getByRole("textbox", { name: "Nama perbandingan" }), { target: { value: "Pilot supervisor" } });
  fireEvent.change(screen.getByRole("combobox", { name: "Apollo Manual" }), { target: { value: "apollo" } });
  fireEvent.change(screen.getByRole("combobox", { name: "SellBird" }), { target: { value: "sellbird" } });
  fireEvent.click(screen.getByRole("button", { name: "Simpan pasangan kampanye" }));
  expect(await screen.findByText("Ditemukan keduanya · 1")).toBeInTheDocument();
  expect(within(screen.getByRole("table")).getByRole("columnheader", { name: /Apollo Manual/ })).toBeInTheDocument();
  const writes = action.mock.calls.filter(([, init]) => init?.method);
  expect(writes).toHaveLength(1);
  expect(writes[0][0]).toBe("/api/admin/acquisition/compare");
  expect(JSON.parse(String(writes[0][1]?.body))).toEqual({
    action: "create", name: "Pilot supervisor", apollo: "apollo", sellbird: "sellbird",
  });
});
