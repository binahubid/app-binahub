import assert from "node:assert/strict";
import path from "node:path";
import { chromium } from "@playwright/test";
import { createServer } from "vite";

const server = await createServer({
  configFile: path.resolve("scripts/assessment-preview/vite.config.ts"),
  server: { host: "127.0.0.1", port: 0, strictPort: true },
});
let browser;
try {
  await server.listen();
  const address = server.httpServer.address();
  assert(address && typeof address === "object");
  const origin = "http://127.0.0.1:" + address.port;
  browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL });
  for (const width of [390,1440]) {
    const page = await browser.newPage({ viewport: { width, height: 850 }, acceptDownloads: true });
    const errors = [];
    const actions = [];
    page.on("pageerror", error => { errors.push(error.message); console.error(error.message); });
    page.on("console", message => { if (message.type() === "error") console.error(message.text()); });
    await page.route("**/*", async route => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.origin !== origin) return route.abort();
      if (!url.pathname.startsWith("/api/konsultan/")) return route.continue();
      if (request.method() === "POST") {
        actions.push(request.postDataJSON());
        return route.fulfill({ json: { success: true, added: 1 } });
      }
      if (url.pathname.endsWith("/prospects")) return route.fulfill({ json: {
        success: true, total: 1, prospects: [{ id: "contact", name: "Kontak Contoh", email: "sample@example.invalid", company: "Perusahaan Contoh",
          source: "Pertemuan HR", stage: "new", consent_at: null, consent_source: null, opted_out_at: null, suppressed: false }],
      } });
      if (url.pathname.endsWith("/broadcast")) return route.fulfill({ json: {
        success: true, campaigns: [], eligible: 1, sender: { name: "Konsultan Contoh", email: "consultant@example.invalid", code: "BH-012345ABCD" }, configured: true,
      } });
      return route.fulfill({ json: { success: true, from: "2026-11-03", to: "2026-12-02", previous: null, current: {
        sales: { leads: 10, won: 3, lost: 2, dealValue: 25000000, pricedDeals: 3, open: 5, overdue: 2 },
        clients: { active: 4, new: 1, atRisk: 1 }, bySource: [{ source: "referral", leads: 10, won: 3, lost: 2, value: 25000000 }],
        pipeline: { identified: 5 }, trend: [{ day: "2026-12-02", leads: 6, won: 2 }],
        email: [{ sender: "consultant", step: 1, campaign: "Kampanye HR", sent: 10, delivered: 8, clicked: 2, bounced: 1, complained: 0, failed: 0, pending: 0 }],
        referrals: { new: 10, verified: 8, assigned: 6, won: 3, review: 2 },
        referralChannels: [{ channel: "inquiry", total: 3, cases: 2 }],
        ads: [{ platform: "google", campaign: "hr-2026", impressions: 10000, clicks: 300, spend: 150000, leads: 3, won: 1 }],
      } } });
    });
    const entry = origin + "/consultant-growth.html";
    await page.goto(entry);
    await page.getByText("Kontak Contoh", { exact: true }).waitFor({ timeout: 12000 }).catch(async error => {
      console.error(await page.locator("body").innerText()); throw error;
    });
    await page.getByLabel("Nama", { exact: true }).fill("Prospek Baru");
    await page.getByLabel("Asal kontak").fill("Jejaring");
    await page.getByRole("button", { name: "Simpan prospek" }).click();
    await page.getByRole("status").getByText("1 prospek ditambahkan.").waitFor();
    assert.equal(actions[0].records[0].email, null);
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));

    await page.goto(entry + "?screen=broadcast");
    await page.getByRole("button", { name: "Buat broadcast" }).click();
    await page.getByLabel("Nama kampanye").fill("Kampanye uji lokal");
    await page.getByLabel("Subjek", { exact: true }).fill("Program pengembangan");
    await page.getByLabel("Isi email", { exact: true }).fill("Berikut informasi program BinaHub.");
    await page.getByRole("checkbox", { name: "Aktifkan" }).first().check();
    await page.getByLabel("Subjek", { exact: true }).last().fill("Tindak lanjut");
    await page.getByLabel("Isi email", { exact: true }).last().fill("Kami siap membantu.");
    await page.getByRole("button", { name: "Tinjau broadcast" }).click();
    await page.getByRole("button", { name: "Jadwalkan broadcast" }).click();
    await page.getByText("Broadcast dijadwalkan.").waitFor();
    assert.equal(actions[1].steps.length, 2);
    assert.equal(actions[2].recipients, null);
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));

    await page.goto(entry + "?screen=admin-broadcast");
    await page.getByRole("heading", { name: "Kampanye konsultan" }).waitFor();
    assert.deepEqual(errors, []);

    await page.goto(entry + "?screen=analytics");
    await page.getByText("60%", { exact: true }).waitFor();
    await page.getByRole("button", { name: "Email", exact: true }).click();
    await page.getByRole("combobox", { name: "Langkah", exact: true }).selectOption("1");
    await page.getByText("80%", { exact: true }).waitFor();
    await page.getByRole("button", { name: "Kampanye Ads", exact: true }).click();
    await page.getByRole("combobox", { name: "Platform", exact: true }).selectOption("google");
    await page.getByText("hr-2026", { exact: true }).waitFor();
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Unduh CSV" }).click();
    assert.equal((await download).suggestedFilename(), "analitik-binahub.csv");
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert.deepEqual(errors, []);
    await page.close();
  }
  console.log("Lulus: Prospek Saya, broadcast dengan follow-up, Analitik, dan ekspor CSV pada 390 dan 1440 px.");
} finally {
  await browser?.close();
  await server.close();
}
