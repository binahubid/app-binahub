import { messageLabels, type Booking, type ConsultantDetail, type ConsultantLead, type Proposal } from "./consultant-client";

export const clientListPath = "/konsultan/clients";
export const agendaPath = "/konsultan/tasks";
export const workSections = {
  summary: "Ringkasan",
  meeting: "Kebutuhan & meeting",
  proposal: "Proposal",
  followup: "Tindak lanjut",
  preparation: "Persiapan deal",
  documents: "Dokumen",
  handoff: "Serah terima",
} as const;
export type WorkSection = keyof typeof workSections;
const sectionIds = Object.keys(workSections) as WorkSection[];
export const workTargets = {
  meeting: ["checklist"],
  proposal: ["draft", "review"],
  followup: ["tasks", "email", "delivery", "activity"],
  summary: ["contact", "schedule", "assignment"],
  preparation: ["preparation"],
  documents: ["documents"],
  handoff: ["handoff"],
} as const;
export type WorkTarget = (typeof workTargets)[WorkSection][number];
export type WorkDestination = { section: WorkSection; target?: WorkTarget; proposalId?: string };
export const documentsDestination = { section: "documents", target: "documents" } as const;
export type ConsultantDocumentKind = "skp" | "invoice" | "bap";

export function consultantDocumentPath(id: string, kind: ConsultantDocumentKind, term?: number, from?: string) {
  const params = new URLSearchParams();
  if (term) params.set("term", String(term));
  if (from) params.set("from", from);
  const query = params.toString();
  return `${clientListPath}/${encodeURIComponent(id)}/dokumen/${kind}${query ? "?" + query : ""}`;
}

export const isRecordId = (value: string | null | undefined): value is string =>
  !!value && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value);

export function readWorkDestination(params: Pick<URLSearchParams, "get">): WorkDestination {
  const value = params.get("step");
  const requestedSection = sectionIds.includes(value as WorkSection) ? value as WorkSection : "summary";
  const focus = params.get("focus");
  const section = requestedSection === "summary" && focus === "handoff" ? "handoff" : requestedSection;
  const chosenProposal = params.get("proposal");
  return {
    section,
    target: (workTargets[section] as readonly string[]).includes(focus ?? "") ? focus as WorkTarget : undefined,
    proposalId: isRecordId(chosenProposal) ? chosenProposal : undefined,
  };
}

export function workUrl(id: string, destination?: WorkDestination, returnTo?: string) {
  const params = new URLSearchParams();
  if (destination) {
    params.set("step", destination.section);
    if (destination.target) params.set("focus", destination.target);
    if (destination.proposalId) params.set("proposal", destination.proposalId);
  }
  if (returnTo) params.set("from", returnTo);
  const query = params.toString();
  return clientListPath + "/" + encodeURIComponent(id) + (query ? "?" + query : "");
}

export function readOwner(params: Pick<URLSearchParams, "get">, fallback: "mine" | "all") {
  const value = params.get("owner");
  return value === "mine" || value === "all" || value === "unassigned" || isRecordId(value) ? value : fallback;
}

export const directoryViews = ["all", "active", "won", "lost", "handoff"] as const;
export function readDirectoryView(params: Pick<URLSearchParams, "get">) {
  const view = params.get("view");
  return directoryViews.includes(view as (typeof directoryViews)[number]) ? view! : "all";
}

export function readPage(params: Pick<URLSearchParams, "get">) {
  const page = Number(params.get("page"));
  return Number.isInteger(page) && page >= 0 && page <= 10000 ? page : 0;
}

export function safeWorkReturn(from: string | null) {
  if (!from?.startsWith("/")) return clientListPath;
  const [path, query] = from.split("?", 2);
  if (path !== clientListPath && path !== agendaPath) return clientListPath;
  const raw = new URLSearchParams(query);
  const params = new URLSearchParams();
  const owner = readOwner(raw, "mine");
  if (owner !== "mine") params.set("owner", owner);
  const page = readPage(raw);
  if (page) params.set("page", String(page));
  if (path === agendaPath && raw.get("kind") === "bookings") params.set("kind", "bookings");
  const view = readDirectoryView(raw);
  if (path === clientListPath && view !== "all") params.set("view", view);
  return params.size ? path + "?" + params.toString() : path;
}

const bookingLabels: Readonly<Record<string, string>> = {
  requested: "Menunggu konfirmasi",
  confirmed: "Terkonfirmasi",
  rescheduled: "Dijadwal ulang",
  cancelled: "Dibatalkan",
  completed: "Selesai",
  no_show: "Tidak hadir",
};

export function bookingLabel(status: string) {
  return Object.hasOwn(bookingLabels, status) ? bookingLabels[status] : "Status jadwal belum diketahui";
}

export function appointmentTime(booking: Booking) {
  return booking.startTime || booking.start_time;
}

export function appointmentEnded(booking: Booking, now: number) {
  return Date.parse(booking.endTime || booking.end_time || "") < now;
}

export function meetingHref(booking: Booking) {
  const href = booking.meetingUrl || booking.meeting_url;
  if (!href || !["confirmed", "rescheduled"].includes(booking.status)) return;
  try {
    if (new URL(href).protocol === "https:") return href;
  } catch {
    return;
  }
}

export function isOpenOpportunity(record: ConsultantLead) {
  return !record.handoff && !["won", "lost"].includes(record.stage);
}

export function canAttachProposal(proposal: Proposal, revision: number | undefined) {
  return !proposal.priceRefresh && revision !== undefined && proposal.checklist_revision === revision
    && (!proposal.discountApprovalRequired || proposal.discountApproval?.status === "approved");
}

type WorkAction = {
  status: string;
  description: string;
  label: string;
  destination: WorkDestination;
  priority?: "urgent" | "soon";
};

type TabAttention = { reason: string; destination: WorkDestination; urgent?: boolean };

export function workTabAttention(
  data: ConsultantDetail,
  next: WorkAction,
  canOperate: boolean,
  isAdmin: boolean,
  checklistComplete: boolean,
  now: number,
  checklistRevision: number | undefined,
): Partial<Record<WorkSection, TabAttention>> {
  const { record } = data;
  if (record.handoff || record.stage === "lost") return {};
  if (isAdmin && !record.assigneeId) return { summary: { reason: next.status, destination: next.destination } };
  if (!canOperate) return {};
  if (record.stage === "won") return {
    [next.destination.section]: { reason: next.label, destination: next.destination },
  };

  const attention: Partial<Record<WorkSection, TabAttention>> = {};
  const scheduledSoon = data.bookings.find((booking) => ["confirmed", "rescheduled"].includes(booking.status)
    && Date.parse(appointmentTime(booking) ?? "") <= now + 15 * 60 * 1000
    && Date.parse(booking.endTime || booking.end_time || "") >= now);
  if (scheduledSoon) {
    attention.summary = { reason: meetingHref(scheduledSoon) ? "Meeting segera dimulai" : "Periksa tautan meeting",
      destination: { section: "summary", target: "schedule" }, urgent: true };
  } else if (data.bookings.some((booking) => booking.status === "requested" && !appointmentEnded(booking, now))) {
    attention.summary = { reason: "Jadwal menunggu konfirmasi", destination: { section: "summary", target: "schedule" } };
  } else if (next.destination.target === "contact") {
    attention.summary = { reason: next.status, destination: next.destination };
  }

  if (!checklistComplete && (next.destination.target !== "contact" || scheduledSoon)) {
    attention.meeting = { reason: data.initialRecommendation?.canUseAnswers ? "Jawaban klien siap ditinjau" : "Checklist belum selesai",
      destination: { section: "meeting", target: "checklist" } };
  }

  const latest = data.proposals[0];
  if (checklistRevision !== undefined) {
    if (latest && !canAttachProposal(latest, checklistRevision)) {
      attention.proposal = { reason: "Proposal perlu revisi", destination: { section: "proposal", target: "draft" } };
    } else if (latest?.status === "draft" && !data.messages.some((message) => message.proposal_id === latest.id
      && ["queued", "processing", "failed", "uncertain"].includes(message.status))) {
      attention.proposal = { reason: "Draf siap ditinjau", destination: { section: "proposal", target: "review", proposalId: latest.id } };
    } else if (!latest && checklistComplete && !data.initialRecommendation?.sentAt) {
      attention.proposal = { reason: "Susun Proposal Pelaksanaan", destination: { section: "proposal", target: "draft" } };
    }
  }

  const email = data.messages[0];
  if (email && ["failed", "uncertain"].includes(email.status)) {
    attention.followup = { reason: messageLabels[email.status], destination: { section: "followup", target: "delivery" }, urgent: true };
  } else {
    const due = data.tasks.find((task) => task.status === "open" && Date.parse(task.due_at) <= now + 24 * 60 * 60 * 1000);
    if (due) {
      const overdue = Date.parse(due.due_at) <= now;
      attention.followup = { reason: overdue ? "Tugas lewat tenggat" : "Tenggat tugas dalam 24 jam",
        destination: { section: "followup", target: "tasks" }, urgent: overdue };
    }
  }
  if (next.destination.section === "documents") {
    attention.documents = { reason: next.label, destination: next.destination };
  } else if (next.destination.section === "handoff") {
    attention.handoff = { reason: next.status, destination: next.destination };
  } else if (latest?.status === "sent" && canAttachProposal(latest, checklistRevision)) {
    attention.preparation = { reason: "Konfirmasi tanggal pelaksanaan", destination: { section: "preparation", target: "preparation" } };
  }
  return attention;
}

export function workAction(
  data: ConsultantDetail,
  canOperate: boolean,
  isAdmin: boolean,
  checklistComplete: boolean,
  now: number,
  checklistRevision: number | undefined,
): WorkAction {
  const { record } = data;
  const latest = data.proposals[0];
  const ready = latest && canAttachProposal(latest, checklistRevision);
  const sent = data.proposals.find((proposal) =>
    proposal.status === "sent" && canAttachProposal(proposal, checklistRevision));
  const email = data.messages[0];

  if (record.handoff) return {
    status: "Serah terima tercatat",
    description: "Kesepakatan sudah diserahkan ke admin untuk persiapan pelaksanaan.",
    label: "Lihat serah terima",
    destination: { section: "handoff", target: "handoff" },
  };
  if (!record.assigneeId && isAdmin) return {
    status: "Belum ada penanggung jawab",
    description: "Tetapkan konsultan aktif agar pekerjaan klien ini bisa dimulai.",
    label: "Tetapkan penanggung jawab",
    destination: { section: "summary", target: "assignment" },
  };
  if (!canOperate) return {
    status: record.assigneeId ? "Peluang tim · Hanya baca" : "Menunggu penugasan admin",
    description: record.assigneeId ? "Lihat perkembangan dan riwayat pekerjaan konsultan yang ditugaskan."
      : "Admin perlu menetapkan penanggung jawab sebelum pekerjaan bisa dimulai.",
    label: "Lihat riwayat aktivitas",
    destination: { section: "followup", target: "activity" },
  };
  if (record.stage === "lost") return {
    status: "Tidak dilanjutkan",
    description: "Peluang sudah ditutup. Riwayatnya tersedia jika Anda perlu meninjau keputusan tersebut.",
    label: "Lihat riwayat aktivitas",
    destination: { section: "followup", target: "activity" },
  };
  const preparation = data.workspace?.delivery_preparation;
  if (sent && preparation?.confirmed && preparation.proposalId === sent.id) return {
    status: "Pelaksanaan sudah disepakati",
    description: "Mulai dari SKP. Termin di SKP menentukan Invoice dan BAP yang perlu disiapkan.",
    label: "Buka dokumen",
    destination: documentsDestination,
  };
  if (record.stage === "won") return {
    status: "Program disepakati",
    description: sent ? "Lengkapi kesepakatan pelaksanaan dan finalkan tanggal bersama klien." : "Serah terima memerlukan proposal terbaru yang sudah dikirim. Periksa riwayat jika ada langkah yang belum tercatat.",
    label: sent ? "Buka persiapan deal" : "Periksa proposal",
    destination: sent ? { section: "preparation", target: "preparation" } : { section: "proposal", target: "review" },
  };
  const nextMeeting = data.bookings.find((booking) => {
    const start = Date.parse(appointmentTime(booking) ?? "");
    const end = Date.parse(booking.endTime || booking.end_time || "");
    return ["confirmed", "rescheduled"].includes(booking.status)
      && start <= now + 15 * 60 * 1000 && end >= now;
  });
  if (nextMeeting) return {
    priority: "urgent",
    status: meetingHref(nextMeeting) ? "Meeting segera dimulai" : "Periksa tautan meeting",
    description: meetingHref(nextMeeting) ? "Jadwal sudah terkonfirmasi. Buka tautan pada bagian jadwal konsultasi."
      : "Meeting segera dimulai. Periksa tautan di undangan kalender.",
    label: "Lihat jadwal meeting",
    destination: { section: "summary", target: "schedule" },
  };
  const overdue = data.tasks.find((task) => task.status === "open" && Date.parse(task.due_at) <= now);
  const deliveryIssue = email?.status === "uncertain" || email?.status === "failed";
  if (email && (deliveryIssue || (!overdue && ["queued", "processing"].includes(email.status)))) return {
    priority: deliveryIssue ? "urgent" : undefined,
    status: messageLabels[email.status],
    description: deliveryIssue ? "Periksa status dan penerima di riwayat sebelum menyiapkan pengiriman baru."
      : "Pantau status dan waktu kirim di riwayat pengiriman.",
    label: "Lihat status email",
    destination: { section: "followup", target: "delivery" },
  };
  const due = overdue ?? data.tasks.find((task) =>
    task.status === "open" && Date.parse(task.due_at) <= now + 24 * 60 * 60 * 1000);
  if (due) return {
    priority: overdue ? "urgent" : "soon",
    status: overdue ? "Tugas lewat tenggat" : "Tenggat tugas dalam 24 jam",
    description: due.title,
    label: "Buka tugas",
    destination: { section: "followup", target: "tasks" },
  };
  const earlyStage = record.stage === "identified" || record.stage === "qualified";
  const scheduled = data.bookings.some((booking) => ["confirmed", "rescheduled"].includes(booking.status) && !appointmentEnded(booking, now));
  if (!checklistComplete && data.initialRecommendation?.canUseAnswers) return {
    status: "Jawaban klien siap ditinjau",
    description: "Baca rekomendasi dan gunakan jawaban klien jika kebutuhannya masih sesuai.",
    label: "Tinjau jawaban klien",
    destination: { section: "meeting", target: "checklist" },
  };
  if (!checklistComplete && earlyStage && !scheduled) return {
    status: record.stage === "identified" ? "Peluang baru" : "Kebutuhan awal perlu diklarifikasi",
    description: "Periksa kontak dan jalur masuk. Hubungi klien untuk mengonfirmasi tujuan atau menyiapkan konsultasi.",
    label: "Tinjau kontak klien",
    destination: { section: "summary", target: "contact" },
  };
  if (!checklistComplete) return {
    status: "Checklist belum selesai",
    description: "Lengkapi jawaban yang masih diperlukan agar sistem dapat menyusun draf dari checklist.",
    label: "Lengkapi checklist",
    destination: { section: "meeting", target: "checklist" },
  };
  if (checklistRevision === undefined) return {
    status: "Checklist selesai",
    description: "Buka Proposal untuk memuat versi checklist terbaru.",
    label: "Susun Proposal Pelaksanaan",
    destination: { section: "proposal", target: "draft" },
  };
  if (latest?.discountApprovalRequired && !latest.priceRefresh && latest.checklist_revision === checklistRevision
    && latest.discountApproval?.status !== "approved") {
    const decision = latest.discountApproval?.status;
    return {
      status: decision === "pending" ? "Menunggu keputusan CEO"
        : decision === "rejected" ? "Pengecualian diskon ditolak" : "Diskon memerlukan persetujuan CEO",
      description: decision === "pending" ? "Pantau keputusan di riwayat revisi."
        : decision === "rejected" ? "Tinjau catatan CEO dan siapkan revisi penawaran." : "Cantumkan alasan negosiasi pada revisi yang akan diajukan.",
      label: "Tinjau proposal",
      destination: { section: "proposal", target: "review", proposalId: latest.id },
    };
  }
  if (latest && !ready) return {
    status: "Proposal perlu revisi",
    description: latest.priceRefresh ? "Tarif katalog untuk draf ini sudah bisa dihitung. Buat revisi untuk memperbarui estimasi."
      : "Kebutuhan berubah setelah proposal ini dibuat. Buat revisi dari checklist terbaru sebelum mengirim.",
    label: "Buat revisi",
    destination: { section: "proposal", target: "draft" },
  };
  if (latest?.status === "draft") return {
    status: "Draf siap ditinjau",
    description: "Periksa isi dan biaya pada PDF sebelum menyiapkan pengiriman.",
    label: "Tinjau proposal",
    destination: { section: "proposal", target: "review", proposalId: latest.id },
  };
  if (latest?.status === "sent") return {
    status: "Proposal sudah dikirim",
    description: "Catat balasan klien atau jadwalkan tindak lanjut. Jika klien setuju, konfirmasi detail dan tanggal di Persiapan deal.",
    label: "Tindak lanjuti klien",
    destination: { section: "followup", target: "email" },
  };
  if (data.initialRecommendation?.sentAt) return {
    status: "Rekomendasi awal sudah dikirim",
    description: "Tindak lanjuti rekomendasi. Siapkan Proposal Pelaksanaan jika klien membutuhkan rincian pelaksanaan dan estimasi investasi.",
    label: "Tindak lanjuti rekomendasi",
    destination: { section: "followup", target: "email" },
  };
  return {
    status: "Checklist selesai",
    description: "Gunakan kebutuhan yang sudah ditinjau untuk membuat draf proposal.",
    label: "Susun Proposal Pelaksanaan",
    destination: { section: "proposal", target: "draft" },
  };
}
