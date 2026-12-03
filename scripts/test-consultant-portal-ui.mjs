import assert from "node:assert/strict";
import { createServer } from "node:http";
import { chromium, expect } from "@playwright/test";
import { createElement } from "react";
import { Document, Page, Text, renderToBuffer } from "@react-pdf/renderer";

const origin = "http://127.0.0.1:4390";
const api = "http://127.0.0.1:4389";
const alice = "00000000-0000-4000-8000-000000000001";
const bob = "00000000-0000-4000-8000-000000000002";
const lead = "00000000-0000-4000-8000-000000000003";
const peerLead = "00000000-0000-4000-8000-000000000004";
const proposal = "00000000-0000-4000-8000-000000000005";
const date = "2099-01-01T10:00:00.000Z";
const material = await renderToBuffer(createElement(Document, null,
  ...["pertama", "kedua"].map((label) =>
    createElement(Page, { key: label, size: "A4", style: { padding: 40 } },
      createElement(Text, null, `Contoh halaman ${label} — Versi 3`),
    ),
  ),
));
const user = {
  id: alice,
  email: "alice@example.invalid",
  role: "authenticated",
  aud: "authenticated",
  app_metadata: { role: "consultant" },
  user_metadata: { full_name: "Alicia Konsultan" },
};
const jwtPart = (data) =>
  Buffer.from(JSON.stringify(data)).toString("base64url");
const accessToken = `${jwtPart({ alg: "HS256", typ: "JWT" })}.${jwtPart({ sub: alice, exp: 4102444800, role: "authenticated" })}.synthetic`;
const fixture = {
  access_token: accessToken,
  token_type: "bearer",
  refresh_token: "synthetic",
  expires_at: 4102444800,
  expires_in: 86400,
  user,
};
const definition = {
  version: "synthetic",
  stages: ["Konteks", "Tantangan", "Dampak", "Sasaran", "Kesiapan"],
  fields: [
    {
      key: "example",
      questionId: "Q01",
      label: "Konteks kebutuhan",
      type: "text",
      required: false,
    },
    { key: "challenge", questionId: "Q04", label: "Tantangan utama", type: "text", maxLength: 500, required: true },
  ],
  screens: [["Q01"], [], [], ["Q04"]],
};
const members = [
  { id: alice, name: "Alicia Konsultan", active: true },
  { id: bob, name: "Budi Konsultan", active: true },
];
const record = {
  id: lead,
  company: "PT Uji Konsultasi",
  name: "Klien Simulasi",
  email: "client@example.invalid",
  phone: "0800000000",
  stage: "consultation",
  assigneeId: alice,
  assigneeName: members[0].name,
  version: 1,
  checklistStatus: "in_progress",
  canEdit: true,
  handoff: null,
  origin: { kind: "recommendation", label: "Rekomendasi Program", status: "recorded" },
};
const readOnly = {
  ...record,
  id: peerLead,
  company: "PT Agenda Tim",
  assigneeId: bob,
  assigneeName: members[1].name,
  origin: { kind: "assessment_team", label: "Diagnosis Tim / Organisasi", status: "recorded" },
  canEdit: false,
};
const catalog = [
  {
    code: "SS-01",
    name: "Program Kepemimpinan",
    dailyRateIdr: 25000000,
    additionalParticipantRateIdr: 1000000,
    includedParticipants: 30,
    capacity: "Hingga 30 peserta",
    pricingModel: "Tarif Harian Standar",
  },
  {
    code: "SS-12",
    name: "Trust & Psychological Safety",
    dailyRateIdr: 25000000,
    additionalParticipantRateIdr: 1000000,
    includedParticipants: 30,
    capacity: "Hingga 30 peserta",
    pricingModel: "Tarif Harian Standar",
  },
];
const testServer = createServer((req, res) => {
  // These server requests come from the real Next.js middleware.
  res.setHeader("Content-Type", "application/json");
  if (req.url === "/auth/v1/user") return res.end(JSON.stringify(user));
  if (req.url === "/api/auth/role")
    return res.end(
      JSON.stringify({
        success: true,
        role: "consultant",
        fullName: user.user_metadata.full_name,
      }),
    );
  res.writeHead(404);
  res.end("{}");
});
await new Promise((resolve) => testServer.listen(4389, "127.0.0.1", resolve));
const browser = await chromium.launch({ channel: "chrome", headless: true });
let checks = 0;

try {
  for (const width of [1440, 1024, 390, 320]) {
    const context = await browser.newContext({
      viewport: { width, height: 900 },
    });
    await context.addCookies([
      {
        name: "sb-127-auth-token",
        value:
          "base64-" +
          Buffer.from(JSON.stringify(fixture)).toString("base64url"),
        url: origin,
      },
    ]);
    await context.addInitScript(() => {
      document.addEventListener("DOMContentLoaded", () => {
        const style = document.createElement("style");
        style.textContent = "nextjs-portal { display: none !important }";
        document.head.append(style);
      });
    });
    const page = await context.newPage();
    let asAdmin = false, availabilityFailure = false;
    let sessionChecks = 0, defaultReads = 0;
    let personalReads = 0, checklistRevision = 1, answers = {};
    let recommendation;
    let preparation = null;
    let suggestionsFromCatalog = false;
    const requests = [];
    const pageErrors = [],
      writes = [];
    const local = { ...record, stage: width === 1440 ? "identified" : record.stage },
      proposals = [],
      messages = [],
      tasks = [];
    const session = () => ({ id: alice, role: asAdmin ? "admin" : "consultant", name: members[0].name, isAdmin: asAdmin });
    const bookings = [
      { id: "scheduled-1", leadId: lead, title: "Konfirmasi waktu konsultasi", company: record.company,
        assigneeName: members[0].name, startTime: date, endTime: "2099-01-01T11:00:00.000Z", status: "requested", meetingUrl: "https://meeting.example.invalid/waiting" },
      { id: "scheduled-2", leadId: lead, title: "Jadwal konsultasi sebelumnya", company: record.company,
        startTime: "2020-11-16T03:00:00.000Z", endTime: "2020-11-16T04:00:00.000Z", status: "confirmed", meetingUrl: "https://meeting.example.invalid/past" },
    ];
    page.on("pageerror", (error) => pageErrors.push(error.message));
    page.on("request", (request) => {
      const url = new URL(request.url());
      if (url.origin === api) requests.push([request.method(), url.pathname, url.search]);
    });
    await page.route("**/*", async (route) => {
      const url = new URL(route.request().url());
      if (url.origin === origin) return route.continue();
      if (url.origin !== api) return route.abort();
      const method = route.request().method();
      const headers = {
        "Access-Control-Allow-Origin": origin,
        "Access-Control-Allow-Credentials": "true",
        "Access-Control-Allow-Headers": "*",
        "Access-Control-Allow-Methods": "GET, POST, PATCH, OPTIONS",
      };
      const reply = (json, status = 200) =>
        route.fulfill({ json, status, headers });
      if (method === "OPTIONS")
        return route.fulfill({
          status: 204,
          headers: {
            ...headers,
            "Access-Control-Allow-Headers":
              "authorization,content-type,x-request-id",
          },
        });
      const path = url.pathname;
      if (path.startsWith("/auth/v1/")) return reply(user);
      if (path.startsWith("/api/telemetry/")) return reply({ success: true });
      assert.equal(
        (await route.request().allHeaders()).authorization,
        `Bearer ${accessToken}`,
        path,
      );
      if (asAdmin && path === "/api/admin/consultants" && url.searchParams.get("view") === "assignees") {
        return availabilityFailure
          ? reply({ error: "Daftar akun AMS belum dapat diperiksa." }, 503)
          : reply({ members: [{ id: alice, name: members[0].name }] });
      }
      if (path.startsWith("/api/admin"))
        throw new Error("Consultant UI called an admin API");
      if (path === "/api/konsultan/session") {
        sessionChecks++;
        return reply(session());
      }
      if (path === "/api/konsultan") {
        if (!url.search) defaultReads++;
        const owner = url.searchParams.get("owner");
        if (owner === "mine" && !url.searchParams.get("search")) {
          personalReads++;
          if (personalReads === 1) await new Promise(resolve => setTimeout(resolve, 750));
        }
        const records =
          owner === "mine"
            ? [local]
            : owner === bob
              ? [readOnly]
              : [local, readOnly];
        return reply({
          ...(owner === "mine" ? { session: session() } : {}),
          records,
          members,
          catalog,
          page: 0,
          pageSize: 20,
          total: records.length,
          summary: {
            active: records.length,
            overdue: 0,
            proposals: proposals.length,
            handoffs: 0,
          },
          tasks,
          bookings: bookings.slice(0, 1),
        });
      }
      if (path === "/api/konsultan/referrals") {
        assert.equal(method, "GET");
        return reply({ connected: true, total: 1, page: 0,
          share: url.searchParams.get("share") ? { code: "BH-012345ABCD", enabled: true } : undefined,
          totals: { visits: 3, incoming: 0, verified: 1, inProgress: 1, successful: 0, review: 0 },
          records: [{ id: lead, leadId: lead, name: "Prospek dari referral", stage: "verified", channels: ["recommendation"], updatedAt: date }],
        });
      }
      if (path === "/api/konsultan/agenda") {
        const diary = url.searchParams.get("kind") === "bookings" ? bookings : tasks.filter(item => item.status === "open");
        return reply({ records: diary, total: diary.length, pageSize: 20 });
      }
      const read = path.includes(peerLead),
        current = read ? readOnly : local;
      if (method === "GET" && path.endsWith("/messages")) {
        assert(!read, "Read-only work must not request the consultant's email identity");
        return reply({
          from: `${members[0].name} | BinaHub <assessment@example.invalid>`,
          to: current.email,
          replyTo: user.email,
        });
      }
      if (method !== "GET") {
        assert(!read, "Read-only detail must not mutate");
        const body = route.request().postDataJSON();
        if (path.endsWith("/proposals/suggestions")) {
          return reply(suggestionsFromCatalog
            ? { source: "catalog", status: "review", programs: [{ code: "SS-12", reason: "Membangun kepercayaan antaranggota tim." }] }
            : {
                source: recommendation ? "initial" : "checklist",
                status: "suggested",
                programs: [{ code: catalog[0].code, reason: "Koordinasi tim yang lebih efektif." }],
              });
        }
        writes.push(body);
        if (path.endsWith("/proposals")) {
          proposals.push({
            id: proposal,
            revision: 1,
            status: "draft",
            checklist_revision: checklistRevision,
            created_at: date,
            snapshot: {
              programs: [{ ...catalog[0], total: 50000000 }],
              days: 2,
              participants: 20,
              venue: "indoor",
              location: "Jakarta",
              additionalComponents: body.additionalComponents ?? [],
              total: 56_000_000,
              priceNote: "Estimasi program",
            },
          });
          return reply(proposals[0]);
        }
        if (path.endsWith("/messages")) {
          messages.push({
            id: body.id,
            proposal_id: body.proposalId,
            kind: body.kind,
            status: "queued",
            scheduled_at: body.scheduledAt,
            envelope: {
              subject: body.subject,
              body: body.body,
              senderName: members[0].name,
              to: local.email,
              replyTo: user.email,
            },
          });
          return reply({ message: messages[0] }, 202);
        }
        if (body.action === "client_answers") {
          assert.equal(body.sourceId, recommendation.id);
          recommendation.canUseAnswers = false;
          current.checklistStatus = "completed";
          checklistRevision++;
        }
        if (body.action === "task")
          tasks.push({
            id: body.id,
            lead_id: lead,
            due_at: body.dueAt,
            title: body.title,
            status: "open",
            revision: 1,
          });
        if (body.action === "complete_task") tasks[0].status = "completed";
        if (body.action === "cancel_message") messages[0].status = "cancelled";
        if (body.action === "delivery_preparation") preparation = body.preparation;
        if (body.action === "handoff") {
          local.stage = "won";
          local.handoff = { note: body.note, requestedAt: date, proposalId: proposal, delivery: preparation, outcomes: body.outcomes };
        }
        if (path.endsWith("/meeting")) {
          current.checklistStatus = body.status;
          answers = body.answers;
          checklistRevision++;
        }
        current.version++;
      }
      if (path.endsWith("/meeting"))
        return reply({
          checklist: {
            id: current.id,
            contact: {
              name: current.name,
              company: current.company,
              email: current.email,
            },
            status: current.checklistStatus,
            revision: current.version,
            answers: read ? {} : answers,
            notes: "Catatan uji",
            updated_at: date,
          },
          original: {},
          definition,
        });
      if (path.endsWith("/materials/product-knowledge")) {
        assert.equal(url.searchParams.get("view"), "preview", "The original Product Knowledge PDF must not reach this browser");
        const number = Number(url.searchParams.get("page") || 1);
        const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="849"><rect width="600" height="849" fill="#fff"/><rect width="600" height="320" fill="#0b2c6b"/></svg>';
        const chapterTitle = ["Panduan Product Knowledge", "Indeks Program", "Trust & Psychological Safety"];
        return reply({
          revision: "synthetic-edition", total: 3,
          chapters: chapterTitle.map((title, index) => ({ number: index + 1, title })),
          page: {
            number, width: 600, height: 849,
            image: "data:image/svg+xml;base64," + Buffer.from(svg).toString("base64"),
            text: ["Contoh halaman pertama — Versi 3", "Contoh halaman kedua — Versi 3", "Sasaran pembelajaran"][number - 1],
            links: number === 2 ? [{ left: .1, top: .2, width: .7, height: .08, page: 3 }] : [],
          },
        });
      }
      if (path.endsWith("/pdf") || path.endsWith("/recommendation") || path.startsWith("/api/konsultan/materials/"))
        return route.fulfill({
          headers: { ...headers, "Content-Type": "application/pdf",
            ...(path.endsWith("/pdf") && !path.startsWith("/api/konsultan/materials/") ? {
              "Content-Disposition": 'attachment; filename="Proposal-BinaHub-BH-209901-0123456789.pdf"',
              "Access-Control-Expose-Headers": "Content-Disposition",
            } : {}),
          },
          body: path.startsWith("/api/konsultan/materials/")
            ? material
            : "%PDF-1.4\n%%EOF",
        });
      return reply({
        record: current,
        initialRecommendation: read ? undefined : recommendation,
        deliveryDraft: read ? undefined : {
          goal: "Perkuat koordinasi antar tim",
          goalAgreed: false,
          indicators: [{ text: "Contoh penerapan hasil lokakarya", agreed: false }],
        },
        proposalDefaults: read ? undefined : { people: 50, participants: 50, days: 2, venue: "indoor", location: "Jakarta", spiritualOptIn: false },
        bookingUrl: read ? undefined : "https://cal.com/binahub/konsultasi",
        workspace: {
          version: current.version,
          checklist_revision: checklistRevision,
          delivery_preparation: read ? null : preparation,
          source_id: null,
        },
        tasks: read ? [] : tasks,
        proposals: read ? [] : proposals,
        messages: read ? [] : messages,
        sources: [],
        activities: [],
        activityTotal: 0,
        bookings: read ? [] : bookings,
      });
    });

    await page.goto(`${origin}/konsultan`, { waitUntil: "domcontentloaded" });
    try {
      await expect(page.getByRole("status").filter({ hasText: "Memverifikasi akses Anda…" }))
        .toHaveAttribute("data-layout", "compact");
      await page.getByRole("heading", { name: "Beranda konsultan" }).waitFor({ timeout: 18_000 });
    } catch (error) {
      console.error("Portal fixture", { sessionChecks, defaultReads, personalReads, pageErrors, requests });
      console.error("Portal text", (await page.locator("body").innerText()).slice(0, 1500));
      throw error;
    }
    const mine = page.getByRole("link", { name: "PT Uji Konsultasi", exact: true });
    const peer = page.getByRole("link", { name: "PT Agenda Tim", exact: true });
    await page.getByRole("region", { name: "Prioritas saya" }).getByRole("link", { name: "Lanjutkan peluang" }).waitFor();
    for (const label of ["Lihat jadwal", "Lihat semua peluang"]) {
      const link = page.getByRole("link", { name: label, exact: true });
      await expect(link).toBeVisible();
      assert.equal(await link.innerText(), "");
      const box = await link.boundingBox();
      assert(box && box.width >= 44 && box.height >= 44);
    }
    await expect.poll(() => requests.some(([method, path]) => method === "GET" && path === `/api/konsultan/${lead}`)).toBe(true);
    const portalNav = page.getByRole("navigation", { name: "Portal konsultan" });
    await portalNav.getByRole("link", { name: "Klien & peluang" }).click();
    await page.getByRole("heading", { name: "Klien & peluang" }).waitFor();
    await mine.waitFor();
    assert.equal(await peer.count(), 0);
    await portalNav.getByRole("link", { name: "Beranda", exact: true }).click();
    await page.getByRole("heading", { name: "Beranda konsultan" }).waitFor();
    await page.getByRole("link", { name: "Lanjutkan peluang" }).waitFor();
    assert.equal(sessionChecks, 0, "The initial authorized personal list verifies the shell without a second API call");
    assert.equal(defaultReads, 1, "Do not reload the team summary during navigation");
    assert.equal(personalReads, 1, "Home and Clients must share the personal list within the session");
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await page.screenshot({ path: `tmp/consultant-dashboard-${width}.png` });
    checks++;
    await page.getByRole("link", { name: "Kembali ke AMS", exact: true }).filter({ visible: true })
      .evaluate(link => { if (link.hostname !== "ams.binahub.id") throw new Error("Invalid AMS destination"); });
    await portalNav.getByRole("link", { name: "Referral", exact: true }).click();
    await page.getByRole("heading", { name: "Referral saya", exact: true }).waitFor();
    await expect(page.getByRole("textbox", { name: "Tautan referral Anda" })).toHaveValue("https://binahub.id/?ref=BH-012345ABCD");
    await expect(page.getByRole("link", { name: "Buka peluang", exact: true })).toHaveAttribute("href", "/konsultan/clients/" + lead);
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.screenshot({ path: "tmp/consultant-referrals-" + width + ".png" });
    await portalNav.getByRole("link", { name: "Beranda", exact: true }).click();
    await page.getByRole("link", { name: "Lihat semua peluang" }).click();
    await peer.waitFor();
    await page.getByLabel("Penanggung jawab").selectOption(bob);
    await page.getByRole("searchbox", { name: "Cari klien" }).fill("Agenda Tim");
    await Promise.all([
      page.waitForRequest(request => new URL(request.url()).searchParams.get("search") === "Agenda Tim"),
      page.getByRole("button", { name: "Cari", exact: true }).click(),
    ]);
    await peer.click();
    await page.getByRole("heading", { name: "PT Agenda Tim" }).waitFor();
    await page.getByText("Diagnosis Tim / Organisasi", { exact: true }).waitFor();
    await page.getByRole("heading", { name: "Peluang tim · Hanya baca" }).waitFor();
    assert.equal(await page.getByRole("navigation", { name: "Detail peluang" }).locator("button[aria-describedby]").count(), 0);
    await page.getByRole("button", { name: "Kebutuhan & meeting" }).click();
    await page.getByText("Catatan uji", { exact: true }).waitFor();
    assert.equal(
      await page.getByRole("button", { name: "Simpan sesi" }).count(),
      0,
    );
    await page.getByRole("button", { name: "Proposal", exact: true }).click();
    assert.equal(
      await page.getByRole("button", { name: "Buat draf proposal" }).count(),
      0,
    );
    await page
      .getByRole("button", { name: "Tindak lanjut", exact: true })
      .click();
    assert.equal(
      await page.getByRole("button", { name: "Tambah tugas" }).count(),
      0,
    );
    assert.equal(writes.length, 0);
    checks++;

    await page.locator(`a[href="/konsultan/clients?owner=${bob}"]`).click();
    await peer.waitFor();
    assert.equal(await page.getByLabel("Penanggung jawab").inputValue(), bob);
    assert.equal(await page.getByRole("searchbox", { name: "Cari klien" }).inputValue(), "Agenda Tim");
    assert(!page.url().includes("Agenda"), "Keep search text out of the browser URL");
    await page.getByRole("button", { name: "Hapus pencarian" }).click();
    await page.getByRole("button", { name: "Tanggung jawab saya" }).click();
    await mine.waitFor();
    assert.equal(await peer.count(), 0);
    checks++;
    await mine.click();
    const detailNav = page.getByRole("navigation", { name: "Detail peluang" });
    await detailNav.waitFor();
    await expect(detailNav.getByRole("button").last()).toHaveText("Serah terima");
    await expect(detailNav.getByRole("button")).toHaveCount(6);
    const initialDetailReads = requests.filter(([method, path]) => method === "GET" && path === `/api/konsultan/${lead}`).length;
    assert.equal(initialDetailReads, 1, "The warmed priority detail must serve the first visit with one API read");
    if (width === 1440) {
      await page.getByRole("heading", { name: "Peluang baru" }).waitFor();
      await page.getByRole("button", { name: "Tinjau kontak klien" }).click();
      await page.locator("#work-contact").getByRole("button", { name: "Siapkan email" }).waitFor();
      local.stage = "consultation";
      await page.getByRole("button", { name: "Perbarui", exact: true }).click();
      checks++;
    }
    await page.getByRole("heading", { name: "Checklist belum selesai" }).waitFor();
    const proposalTab = detailNav.getByRole("button", { name: "Proposal", exact: true });
    await expect(detailNav.getByRole("button", { name: "Kebutuhan & meeting" })).toHaveAccessibleDescription("Checklist belum selesai");
    await expect(detailNav.getByRole("button", { name: "Ringkasan" })).toHaveAccessibleDescription("Jadwal menunggu konfirmasi");
    if (width === 320) {
      await page.getByRole("combobox", { name: "Bahasa tampilan" }).selectOption("en");
      await expect(page.getByRole("button", { name: "Needs and meeting" })).toHaveAccessibleDescription("Checklist incomplete");
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await page.screenshot({ path: "tmp/consultant-tab-attention-en-320.png" });
      await page.getByRole("combobox", { name: "Display language" }).selectOption("id");
    }
    await page.screenshot({ path: `tmp/consultant-next-step-${width}.png` });
    await page.getByRole("button", { name: "Proposal", exact: true }).click();
    await page.getByText("Selesaikan checklist kebutuhan terlebih dahulu.").waitFor();
    assert.equal(await page.getByRole("button", { name: "Buat draf proposal" }).count(), 0);
    await page.getByRole("button", { name: "Buka checklist kebutuhan" }).click();
    const jumpMenu = page.getByRole("combobox", { name: "Lompat ke bagian" });
    await jumpMenu.waitFor();
    assert(await jumpMenu.evaluate(element => element.parentElement.scrollWidth <= element.parentElement.clientWidth));
    const contextSection = page.getByRole("button", { name: /^Konteks / });
    const challengeSection = page.getByRole("button", { name: /^Tantangan / });
    await expect(challengeSection).toHaveAttribute("aria-expanded", "false");
    await jumpMenu.selectOption(await jumpMenu.getByRole("option", { name: /^Tantangan / }).getAttribute("value"));
    await expect(challengeSection).toHaveAttribute("aria-expanded", "true");
    await expect(contextSection).toHaveAttribute("aria-expanded", "false");
    await contextSection.click();
    await expect(contextSection).toHaveAttribute("aria-expanded", "true");
    await expect(challengeSection).toHaveAttribute("aria-expanded", "false");
    await challengeSection.click();
    await expect(contextSection).toHaveAttribute("aria-expanded", "false");
    await challengeSection.click();
    await expect(challengeSection).toHaveAttribute("aria-expanded", "false");
    await page.getByRole("button", { name: "Tandai selesai" }).first().click();
    await page.getByRole("alert").getByText("Lengkapi jawaban yang wajib sebelum menandai sesi selesai.").waitFor();
    const question = page.getByRole("textbox", { name: "Tantangan utama" });
    await question.waitFor();
    assert(await question.evaluate(element => element === document.activeElement));
    assert.equal(writes.length, 0);
    await question.fill("Koordinasi antartim perlu lebih konsisten.");
    await page.getByRole("button", { name: "Tandai selesai" }).first().click();
    await expect(page.getByText("Checklist meeting berhasil diselesaikan.")).toBeVisible();
    const workGuide = page.getByRole("complementary", { name: "Panduan kerja" });
    await expect(workGuide).toContainText(/checklist terbaru|membuat draf proposal/);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
    await page.locator("#work-checklist").getByRole("button", { name: "Susun Proposal Pelaksanaan" }).click();
    checks++;
    await expect(page.getByRole("checkbox", { name: /Program Kepemimpinan/ })).toBeChecked();
    await expect(page.getByLabel("Hari per program")).toHaveValue("2");
    await expect(page.getByLabel("Jumlah peserta")).toHaveValue("50");
    await page.getByText(/20 peserta tambahan/).waitFor();
    const draft = page.locator("#work-draft");
    const programsPanel = draft.getByRole("region", { name: "Program yang diusulkan" });
    const deliveryPanel = draft.getByRole("region", { name: "Rencana pelaksanaan" });
    const programBounds = await programsPanel.boundingBox(), deliveryBounds = await deliveryPanel.boundingBox();
    if (width >= 1440) assert(programBounds.x + programBounds.width <= deliveryBounds.x);
    else assert(programBounds.y + programBounds.height <= deliveryBounds.y);
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    if (width === 1440) await draft.screenshot({ path: "tmp/consultant-proposal-delivery-1440.png" });
    if (width === 390) {
      await programsPanel.locator("summary").click();
      const search = programsPanel.getByRole("searchbox", { name: "Cari program" });
      await search.fill("Psychological");
      await expect(page.getByRole("checkbox", { name: /Trust & Psychological Safety/ })).toBeVisible();
      await search.fill("tidak ditemukan");
      await expect(programsPanel.getByText("Tidak ada program yang sesuai dengan pencarian.")).toBeVisible();
      suggestionsFromCatalog = true;
      await programsPanel.getByRole("button", { name: "Cocokkan program" }).click();
      await expect(programsPanel.getByText(/Opsi dari katalog berdasarkan checklist/)).toBeVisible();
      await expect(page.getByRole("checkbox", { name: /Trust & Psychological Safety/ })).not.toBeChecked();
      if (!(await search.isVisible())) await programsPanel.locator("summary").click();
      await search.fill("");
      await expect(page.getByRole("checkbox", { name: /Program Kepemimpinan/ })).toBeChecked();
      await programsPanel.locator("summary").click();
      suggestionsFromCatalog = false;
      checks++;
    }
    await draft.getByText("Catatan untuk proposal", { exact: false }).click();
    await expect(page.getByLabel("Ruang lingkup untuk klien")).toHaveAttribute("placeholder", /Simulasi koordinasi lintas divisi/);
    await page.getByLabel("Jumlah peserta").fill("20");
    await page.locator('select[name="venue"]').selectOption("indoor");
    await page.getByLabel("Lokasi").fill("Jakarta");
    const addComponent = page.getByRole("button", { name: "Tambah komponen" });
    await addComponent.click();
    await page.getByLabel("Nama komponen 1").fill("Sewa ruang pelatihan");
    await page.getByLabel("Total komponen 1 (Rp)").fill("3500000");
    await addComponent.click();
    await page.getByLabel("Nama komponen 2").fill("Akomodasi");
    const saveDraft = page.getByRole("button", { name: "Buat draf proposal" });
    await expect(saveDraft).toBeDisabled();
    await page.getByLabel("Total komponen 2 (Rp)").fill("2500000");
    await saveDraft.click();
    await page
      .getByText("Draf proposal tersimpan. Tinjau PDF sebelum mengirim.")
      .waitFor();
    const proposalWrite = writes.find(write => Array.isArray(write.programCodes));
    assert.deepEqual(proposalWrite?.programCodes, [catalog[0].code]);
    assert.deepEqual(proposalWrite?.additionalComponents, [
      { name: "Sewa ruang pelatihan", amountIdr: 3500000 },
      { name: "Akomodasi", amountIdr: 2500000 },
    ]);
    const proposalReview = page.locator(`details#proposal-${proposal}`);
    await proposalReview.getByText(/Revisi 1 · Draf siap ditinjau · Rp56\.000\.000/).waitFor();
    await expect(proposalReview.getByText(/Akomodasi · Rp2\.500\.000/)).toBeVisible();
    await proposalReview.getByRole("button", { name: "Siapkan pengiriman proposal" }).waitFor();
    await expect(proposalTab).toHaveAccessibleDescription("Draf siap ditinjau");
    await expect(workGuide).toContainText("Periksa isi dan biaya pada PDF");
    assert.equal(await proposalReview.evaluate(element => element.open), true);
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Unduh PDF" }).click();
    assert.equal(
      (await download).suggestedFilename(),
      "Proposal-BinaHub-BH-209901-0123456789.pdf",
    );
    checks++;
    await proposalReview.getByRole("button", { name: "Siapkan pengiriman proposal" }).click();
    const email = page.locator("#work-email");
    await email.getByRole("heading", { name: "Siapkan email" }).waitFor();
    assert.equal(await email.getByLabel("Jenis email").inputValue(), "proposal");
    assert.equal(await email.getByLabel("Lampiran proposal").inputValue(), proposal);
    await expect(email.getByLabel("Isi pesan")).toHaveValue(/usulan kerja sama BinaHub/);
    await expect(email).toContainText("Alicia Konsultan | BinaHub <assessment@example.invalid>");
    await expect(email).toContainText("alice@example.invalid");
    await page.getByLabel("Tugas baru").fill("Konfirmasi jadwal klien");
    await page.getByLabel("Tenggat").fill("2099-01-03T09:00");
    await page.getByRole("button", { name: "Tambah tugas" }).click();
    await page
      .getByRole("heading", { name: "Konfirmasi jadwal klien" })
      .waitFor();
    await page.getByRole("button", { name: "Tandai selesai" }).click();
    await page.getByText("Tugas ditandai selesai.").waitFor();
    checks++;
    await page.getByLabel("Subjek").fill("Proposal konsultasi");
    await page.getByLabel("Isi pesan").fill("Ini pesan pengujian browser.");
    await page.getByRole("button", { name: "Tinjau pengiriman" }).click();
    const mailReview = page.getByRole("dialog");
    await expect(mailReview).toContainText("Kepada client@example.invalid");
    await expect(mailReview).toContainText("Dari Alicia Konsultan | BinaHub <assessment@example.invalid>");
    await expect(mailReview).toContainText("Balasan masuk ke alice@example.invalid");
    await page.getByRole("button", { name: "Antrekan email" }).click();
    await page.locator("#work-delivery").getByText("Email masuk antrean. Pantau statusnya di riwayat pengiriman.").waitFor();
    assert.equal(writes.find(write => write.kind === "proposal").proposalId, proposal);
    await page.getByText("Proposal konsultasi · Menunggu jadwal").click();
    assert.equal(await proposalTab.getAttribute("aria-describedby"), null);
    await page.getByRole("button", { name: "Batalkan pengiriman" }).click();
    await page.getByText("Proposal konsultasi · Dibatalkan").waitFor();
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    checks++;

    checklistRevision++;
    local.version++;
    await page.getByRole("button", { name: "Perbarui", exact: true }).click();
    const nextStep = page.getByRole("region", { name: "Langkah berikutnya" });
    await nextStep.getByRole("heading", { name: "Proposal perlu revisi" }).waitFor();
    await expect(proposalTab).toHaveAccessibleDescription("Proposal perlu revisi");
    await page.getByRole("button", { name: "Siapkan email", exact: true }).click();
    assert(await email.getByLabel("Lampiran proposal").isDisabled());
    await nextStep.getByRole("button", { name: "Buat revisi" }).click();
    await page.getByText(/Revisi 1 · Draf · Perlu revisi/).waitFor();
    assert.equal(await proposalReview.getByRole("button", { name: "Siapkan pengiriman proposal" }).count(), 0);
    checks++;

    messages[0].status = "failed";
    await page.getByRole("button", { name: "Perbarui", exact: true }).click();
    const failedBadge = detailNav.getByRole("button", { name: "Tindak lanjut" });
    await expect(failedBadge).toHaveAccessibleDescription("Gagal diproses");
    await expect(nextStep).toHaveAttribute("data-priority", "urgent");
    await failedBadge.locator('[data-urgent="true"]').waitFor();
    if (width === 390) await page.screenshot({ path: "tmp/consultant-tab-attention-id-390.png" });
    await failedBadge.click();
    await page.waitForURL(/focus=delivery/);
    checks++;

    proposals[0].status = "sent";
    proposals[0].checklist_revision = checklistRevision;
    messages[0].status = "accepted";
    await page.getByRole("button", { name: "Perbarui", exact: true }).click();
    await nextStep.getByRole("heading", { name: "Proposal sudah dikirim" }).waitFor();
    await expect(workGuide).toHaveCount(0);
    await detailNav.getByRole("button", { name: "Serah terima", exact: true }).click();
    await expect(page.getByRole("button", { name: "Tinjau serah terima" })).toHaveCount(0);
    await nextStep.getByRole("button", { name: "Siapkan kesepakatan pelaksanaan" }).click();
    const prep = page.locator("#work-preparation");
    await prep.getByRole("button", { name: "Tambah tahap atau pertemuan" }).click();
    await prep.getByLabel("Nama tahap 1").fill("Tinjau kebutuhan secara daring");
    await prep.getByLabel("Jenis tahap").first().selectOption("online");
    await prep.getByLabel("Jadwal tahap (WIB)").first().fill("2099-01-02T10:00");
    await prep.getByLabel("Lokasi atau tautan pertemuan").first().fill("https://meeting.example.invalid/online");
    await prep.getByLabel("Hasil atau catatan tahap").first().fill("Klien menyetujui lingkup lokakarya.");
    await expect(prep.getByRole("link", { name: "Buka tautan pertemuan" })).toHaveAttribute("href", "https://meeting.example.invalid/online");
    await prep.getByRole("button", { name: "Tambah tahap atau pertemuan" }).click();
    await prep.getByLabel("Nama tahap 2").fill("Tinjau lokasi");
    await prep.getByLabel("Jenis tahap").nth(1).selectOption("offline");
    await prep.getByLabel("Jadwal tahap (WIB)").nth(1).fill("2099-01-04T13:00");
    await prep.getByLabel("Lokasi atau tautan pertemuan").nth(1).fill("Jakarta");
    await prep.getByLabel("Tanggal mulai pelaksanaan").fill("2099-01-20");
    await prep.getByLabel("Tanggal akhir pelaksanaan").fill("2099-01-21");
    await prep.getByLabel("Lokasi atau platform pelaksanaan").fill("Jakarta");
    await prep.getByLabel("PIC klien").fill("Rina");
    await prep.getByLabel("Ruang lingkup yang disepakati").fill("Lokakarya dan refleksi untuk 50 peserta");
    await prep.getByRole("checkbox", { name: /Klien sudah menyetujui/ }).check();
    await prep.getByRole("button", { name: "Simpan persiapan deal" }).click();
    await nextStep.getByRole("heading", { name: "Pelaksanaan sudah disepakati" }).waitFor();
    await expect(workGuide).toContainText("Tinjau tujuan dan indikator");
    assert.equal(preparation.proposalId, proposal);
    assert.deepEqual(preparation.steps.map(step => step.mode), ["online", "offline"]);
    assert.equal(preparation.steps[0].date, "2099-01-02T10:00:00+07:00");
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await nextStep.getByRole("button", { name: "Siapkan serah terima" }).click();
    await expect(detailNav.getByRole("button", { name: "Serah terima", exact: true })).toHaveAttribute("aria-current", "page");
    await expect(page.locator("#work-handoff").getByText(/SS-01 · Program Kepemimpinan/)).toBeVisible();
    await expect(page.locator("#work-handoff").getByText(/Nilai proposal Rp56\.000\.000/)).toBeVisible();
    const handoffNote = page.getByLabel("Kesepakatan klien dan arahan pelaksanaan");
    await handoffNote.fill("Klien menyepakati pelaksanaan di Jakarta.");
    await expect(handoffNote).toBeFocused();
    await expect(workGuide).toContainText("Catat kesepakatan klien");
    await expect(page.getByLabel("Tujuan pelaksanaan")).toHaveValue("Perkuat koordinasi antar tim");
    await expect(page.getByLabel("Indikator keberhasilan 1")).toHaveValue("Contoh penerapan hasil lokakarya");
    await page.getByLabel("Tujuan pelaksanaan").fill("Perkuat koordinasi lintas divisi");
    await page.getByRole("checkbox", { name: "Tujuan disepakati klien" }).check();
    await page.getByRole("button", { name: "Tinjau serah terima" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Serahkan ke admin" }).click();
    await nextStep.getByRole("heading", { name: "Serah terima tercatat" }).waitFor();
    await expect(workGuide).toHaveCount(0);
    await expect(page.locator("#work-handoff").getByText("Klien menyepakati pelaksanaan di Jakarta.", { exact: true })).toBeVisible();
    await expect(page.locator("#work-handoff").getByText("Konfirmasi saat pertemuan awal")).toBeVisible();
    assert.deepEqual(writes.find(write => write.action === "handoff")?.outcomes, {
      goal: "Perkuat koordinasi lintas divisi", goalAgreed: true,
      indicators: [{ text: "Contoh penerapan hasil lokakarya", agreed: false }],
    });
    await expect(nextStep).toHaveAttribute("data-priority", "neutral");
    assert.equal(await detailNav.locator("button[aria-describedby]").count(), 0);
    checks++;

    if (process.env.CONSULTANT_PORTAL_HANDOFF_ONLY === "1") {
      await page.goto(`${origin}/konsultan/clients/${lead}?step=summary&focus=handoff`, { waitUntil: "domcontentloaded" });
      const handoffTab = detailNav.getByRole("button", { name: "Serah terima", exact: true });
      await expect(handoffTab).toHaveAttribute("aria-current", "page");
      const handoffPanel = page.locator("#work-handoff");
      await expect(handoffPanel.getByText("Klien menyepakati pelaksanaan di Jakarta.", { exact: true })).toBeVisible();
      await detailNav.getByRole("button", { name: "Ringkasan", exact: true }).click();
      await expect(handoffPanel).toHaveCount(0);
      await handoffTab.click();
      await expect(handoffPanel).toBeVisible();
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      assert.deepEqual(pageErrors, []);
      await page.screenshot({ path: "tmp/consultant-handoff-" + width + ".png" });
      checks++;
      await page.close();
      continue;
    }

    await portalNav.getByRole("link", { name: "Tugas & jadwal" }).click();
    await page.getByRole("button", { name: "Jadwal", exact: true }).click();
    await page.getByText("Menunggu konfirmasi", { exact: true }).waitFor();
    await page.getByRole("link", { name: "Konfirmasi waktu konsultasi" }).click();
    const schedule = page.locator("#work-schedule");
    await expect(schedule).toBeVisible();
    assert.equal(await schedule.getByRole("link", { name: "Jadwalkan di Cal.com" }).count(), 0,
      "Closed opportunities must not offer a new booking");
    local.handoff = null;
    preparation = null;
    local.stage = "consultation";
    await Promise.all([
      page.waitForResponse(response => new URL(response.url()).pathname === `/api/konsultan/${lead}`),
      page.getByRole("button", { name: "Perbarui", exact: true }).click(),
    ]);
    const bookingLink = schedule.getByRole("link", { name: "Jadwalkan di Cal.com" });
    await expect(bookingLink).toHaveAttribute("href", "https://cal.com/binahub/konsultasi");
    await expect(bookingLink).toHaveAttribute("target", "_blank");

    await schedule.getByText("Tunggu konfirmasi jadwal sebelum membuka meeting.").waitFor();
    await schedule.getByText("Waktu pertemuan sudah lewat.").waitFor();
    assert.equal(await schedule.getByRole("link", { name: "Buka meeting" }).count(), 0);
    checks++;

    if (width === 390) {
      recommendation = {
        id: "00000000-0000-4000-8000-000000000008", submittedAt: date, sentAt: date,
        delivery: "sent", ready: true, canUseAnswers: true,
        programs: [{ code: catalog[0].code, name: catalog[0].name }],
      };
      local.checklistStatus = "in_progress";
      proposals.length = 0;
      messages.length = 0;
      await page.getByRole("button", { name: "Perbarui", exact: true }).click();
      const summaryRecommendation = page.getByRole("region", { name: "Rekomendasi awal klien" });
      await summaryRecommendation.getByText(/Rekomendasi diterima penyedia email/).waitFor();
      await expect(summaryRecommendation.getByRole("button", { name: "Buka PDF rekomendasi" })).toBeVisible();
      const originalPdfRequest = page.waitForRequest(request => request.url().endsWith("/recommendation"));
      const originalPdfTab = context.waitForEvent("page");
      await summaryRecommendation.getByRole("button", { name: "Buka PDF rekomendasi" }).click();
      await originalPdfRequest;
      await (await originalPdfTab).close();
      await summaryRecommendation.getByRole("button", { name: "Tindak lanjuti rekomendasi" }).click();
      await expect(email.getByLabel("Lampiran proposal")).toHaveValue("");
      await expect(email.getByLabel("Isi pesan")).toHaveValue(/rekomendasi program yang sudah BinaHub kirimkan/);
      await proposalTab.click();
      await page.getByRole("region", { name: "Rekomendasi awal klien" }).getByRole("button", { name: "Siapkan Proposal Pelaksanaan" }).click();
      const before = writes.length;
      await page.getByRole("button", { name: "Gunakan jawaban klien" }).click();
      await expect(page.getByRole("checkbox", { name: /Program Kepemimpinan/ })).toBeChecked();
      await expect(page.getByLabel("Jumlah peserta")).toHaveValue("50");
      assert.deepEqual(writes.slice(before).map(write => write.action), ["client_answers"]);
      await page.setViewportSize({ width, height: 1280 });
      await draft.screenshot({ path: "tmp/consultant-proposal-delivery-390.png" });
      await page.setViewportSize({ width, height: 900 });
      checks++;
    }

    await page.goto(`${origin}/konsultan/materials`);
    await page.getByRole("heading", { name: "Materi konsultan" }).waitFor();
    const documents = page.getByRole("region", { name: "Dokumen" });
    assert.equal(await documents.getByRole("article").count(), 2);
    if (width <= 390) {
      for (const card of await documents.getByRole("article").all()) {
        const title = await card.getByRole("heading").boundingBox();
        const read = await card.getByRole("link").boundingBox();
        assert(title.y < read.y && read.x + read.width <= width, "Each document action must fit below the title");
        if (await card.getByRole("heading", {name:/Company Profile/}).count()) {
          const downloadButton = await card.getByRole("button").boundingBox();
          assert.equal(read.y, downloadButton.y);
          assert(downloadButton.x + downloadButton.width <= width);
        } else assert.equal(await card.getByRole("button").count(), 0);
      }
      assert(await page.getByRole("link", { name: "Kembali ke AMS" }).filter({ visible: true }).isVisible());
    }
    await page.getByRole("combobox", { name: "Bahasa tampilan" }).selectOption("en");
    await page.getByRole("heading", { name: "Consultant materials" }).waitFor();
    await page.getByRole("link", { name: "Read Company Profile BinaHub online" }).waitFor();
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.getByRole("heading", { name: "Consultant materials" }).waitFor();
    assert.equal(await page.getByRole("combobox", { name: "Display language" }).inputValue(), "en");
    await page.getByRole("combobox", { name: "Display language" }).selectOption("id");
    await page.getByRole("heading", { name: "Materi konsultan" }).waitFor();
    await page.screenshot({ path: `tmp/consultant-materials-grid-${width}.png` });
    assert.deepEqual(
      await page.getByRole("link", { name: /^Baca .* di web$/ }).evaluateAll(
        links => links.map(link => link.getAttribute("href")),
      ),
      ["/konsultan/materials/company-profile", "/konsultan/materials/product-knowledge"],
    );
    let readerDownloads = 0;
    page.on("download", () => { readerDownloads++; });
    await page.getByRole("link", { name: "Baca Product Knowledge BinaHub di web" }).click();
    await page.getByText("Halaman 1 dari 3").waitFor();
    const firstPage = page.getByRole("region", { name: "Isi halaman 1", exact: true });
    assert(await firstPage.locator("img").evaluate(async element => {
      await element.decode();
      return element.naturalWidth === 600;
    }));
    await page.getByRole("button", { name: "Halaman berikutnya" }).click();
    await page.getByText("Halaman 2 dari 3").waitFor();
    await page.getByRole("button", { name: "Trust & Psychological Safety", exact: true }).click();
    await page.getByText("Halaman 3 dari 3").waitFor();
    await expect(page.getByRole("region", { name: "Isi halaman 3", exact: true }).locator("img")).toBeVisible();
    await page.getByRole("button", { name: "Indeks program" }).click();
    await page.getByText("Halaman 2 dari 3").waitFor();
    assert.equal(await page.getByRole("button", { name: "Unduh PDF", exact: true }).count(), 0);
    assert.equal(readerDownloads, 0);
    await page.getByRole("button", { name: "Perbesar", exact: true }).click();
    await page.getByRole("button", { name: "Pas layar", exact: true }).click();
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.screenshot({ path: `tmp/consultant-material-${width}.png` });
    await page.getByRole("link", { name: "Semua materi" }).click();
    await page.getByRole("link", { name: "Baca Company Profile BinaHub di web" }).click();
    await page.getByText("Contoh halaman pertama — Versi 3", { exact: true }).waitFor();
    await page.getByRole("button", { name: "Halaman berikutnya" }).click();
    await page.getByText("Contoh halaman kedua — Versi 3", { exact: true }).waitFor();
    await page.getByRole("button", { name: "Perbesar" }).click();
    await page.getByRole("button", { name: "Pas layar" }).waitFor();
    const pdfDownload = page.waitForEvent("download");
    await page.getByRole("button", { name: "Unduh PDF", exact: true }).click();
    assert.equal((await pdfDownload).suggestedFilename(), "BinaHub-company-profile-v3.pdf");
    checks++;

    if (width === 1440) {
      asAdmin = true;
      availabilityFailure = true;
      await page.goto(`${origin}/konsultan/clients/${lead}`);
      await page.getByRole("heading", { name: "Penugasan konsultan" }).waitFor();
      const select = page.locator('select[name="userId"]');
      await page.getByRole("alert").getByText("Daftar akun AMS belum dapat diperiksa.").waitFor();
      assert(await select.isDisabled());
      availabilityFailure = false;
      await page.getByRole("button", { name: "Coba lagi", exact: true }).click();
      await select.getByRole("option", { name: members[0].name }).waitFor({ state: "attached" });
      assert.equal(await select.getByRole("option", { name: members[1].name }).count(), 0);
      assert(await select.isEnabled());
      asAdmin = false;
      checks++;
    }

    if (width === 390 || width === 1440) {
      local.stage = "consultation";
      local.handoff = null;
      await page.goto(`${origin}/konsultan`, { waitUntil: "domcontentloaded" });
      await expect(workGuide).toBeVisible();
      await workGuide.getByRole("button", { name: "Lewati" }).click();
      await expect(workGuide).toHaveCount(0);
      await portalNav.getByRole("link", { name: "Referral", exact: true }).click();
      await page.getByRole("heading", { name: "Referral saya" }).waitFor();
      await portalNav.getByRole("link", { name: "Beranda", exact: true }).click();
      await page.getByRole("heading", { name: "Beranda konsultan" }).waitFor();
      await expect(workGuide).toHaveCount(0);
      await page.reload();
      await expect(workGuide).toBeVisible();

      await page.getByRole("link", { name: "Pengaturan", exact: true }).click();
      const preference = page.getByRole("switch", { name: "Tampilkan panduan kerja" });
      await expect(preference).toBeChecked();
      await preference.uncheck();
      await page.reload();
      await expect(preference).not.toBeChecked();
      await portalNav.getByRole("link", { name: "Beranda", exact: true }).click();
      await page.getByRole("heading", { name: "Beranda konsultan" }).waitFor();
      await expect(workGuide).toHaveCount(0);
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      checks++;
    }

    const adminResponse = await context.request.get(`${origin}/admin/consultants`, { maxRedirects: 0 });
    assert.equal(adminResponse.status(), 303);
    assert.equal(new URL(adminResponse.headers().location, origin).pathname, "/access-denied");
    assert.deepEqual(pageErrors, []);
    checks++;
    await context.close();
  }
  console.log(
    `[PASS] ${checks} portal UI checks at 1440/1024/390/320px; synthetic auth, API, PDF and email`,
  );
} finally {
  await browser.close();
  testServer.close();
}
