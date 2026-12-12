import { apiFetch } from "@/lib/api-fetch";
export type ConsultantSession = {
  id: string;
  name: string;
  isAdmin: boolean;
  role: string;
};
export type ConsultantMember = { id: string; name: string; active: boolean };
export type ConsultantPaymentTerm = { name: string; amountIdr: number; dueOn: string; basis: "advance" | "after_delivery" };
export type ConsultantDocumentIssue = {
  requestedAt: string | null; signedAt: string | null; returnedAt: string | null;
  recipient: string | null; sentAt: string | null;
  sendStatus: "sending" | "accepted" | "failed" | "uncertain" | null;
};
export type ConsultantDocumentStatus = {
  id?: string; revision: number; updatedAt: string; stale: boolean; issue?: ConsultantDocumentIssue | null;
};
export function consultantDocumentIssueLabel(issue: ConsultantDocumentIssue, needsReturn: boolean) {
  if (issue.returnedAt) return "PDF bertanda tangan tersimpan";
  if (issue.sendStatus === "accepted") return needsReturn ? "Menunggu PDF dari klien" : "Diterima penyedia email";
  if (issue.sendStatus === "sending") return "Sedang dikirim";
  if (issue.sendStatus === "failed") return "Pengiriman gagal";
  if (issue.sendStatus === "uncertain") return "Periksa status pengiriman";
  return issue.signedAt ? "Siap dikirim" : "Menunggu tanda tangan admin";
}
export type ConsultantDocumentProgress = {
  total: number;
  skp: ConsultantDocumentStatus | null;
  terms: (ConsultantPaymentTerm & {
    index: number;
    invoice: ConsultantDocumentStatus | null;
    bap: ConsultantDocumentStatus | null;
  })[];
};
export type ConsultantOrigin = {
  kind: "recommendation" | "assessment_team" | "assessment_individual" | "inquiry" | "consultation" | "outbound" | "unknown";
  label: string;
  status: "recorded" | "unrecorded" | "unavailable";
};
export type DeliveryBrief = {
  startDate: string | null;
  endDate: string | null;
  format: "online" | "offline" | "hybrid";
  location: string;
  pic: string;
  scope: string;
};

export type DeliveryPreparation = DeliveryBrief & {
  proposalId: string | null;
  confirmed: boolean;
  steps: { id: string; title: string; mode: "custom" | "online" | "offline"; date: string | null; place: string; note?: string; done: boolean }[];
};

export type DeliveryOutcomes = {
  goal: string;
  goalAgreed: boolean;
  indicators: { text: string; agreed: boolean }[];
};

export type ConsultantLead = {
  id: string;
  name: string;
  company: string;
  email: string;
  phone: string;
  stage: string;
  assigneeId: string | null;
  assigneeName: string;
  canEdit: boolean;
  version: number;
  assignmentRevision: number;
  checklistStatus: string;
  handoff: { note: string; requestedAt: string; proposalId?: string; delivery?: DeliveryPreparation; outcomes?: DeliveryOutcomes } | null;
  updatedAt: string;
  nextAction: string | null;
  nextActionDueAt: string | null;
  origin?: ConsultantOrigin;
};
export type Program = {
  code: string;
  name: string;
  dailyRateIdr: number | null;
  additionalParticipantRateIdr?: number;
  includedParticipants?: number;
  halfDayMinimum?: boolean;
  pricingModel: string;
  capacity: string;
};
export type DiscountApproval = {
  proposal_id: string;
  status: "pending" | "approved" | "rejected";
  requested_at: string;
  reason: string;
  decided_at: string | null;
  decision_note: string | null;
};
export type Proposal = {
  id: string;
  revision: number;
  status: string;
  checklist_revision: number;
  priceRefresh?: boolean;
  discountApprovalRequired?: boolean;
  discountApproval?: DiscountApproval;
  created_at: string;
  snapshot: {
    programs: {
      code: string;
      name: string;
      objectives: string[];
      dailyRate: number | null;
      total: number | null;
      baseTotalIdr?: number;
      priceBasis?: string;
      pricingSource?: "catalog" | "manual";
    }[];
    days: number;
    participants: number;
    venue: string;
    location: string;
    scopeNote: string;
    baseline?: string;
    successTarget?: string;
    nextStep?: string;
    additionalComponents?: { name: string; amountIdr: number | null }[];
    pricedSubtotal?: number | null;
    documentKind?: "formal";
    total: number | null;
    priceNote: string;
    summary: {
      situation: string;
      problem: string;
      impact: string;
      outcome: string;
    };
  };
};
export type Task = {
  id: string;
  lead_id: string;
  title: string;
  due_at: string;
  status: string;
  revision: number;
  company?: string;
  assigneeId?: string;
  assigneeName?: string;
};
export type Booking = {
  id: string;
  leadId?: string;
  lead_id?: string;
  title: string;
  startTime?: string;
  start_time?: string;
  endTime?: string;
  end_time?: string;
  status: string;
  meetingUrl?: string;
  meeting_url?: string;
  assigneeName?: string;
  company?: string;
};
export type ConsultantEmailIdentity = {
  from: string;
  to: string;
  replyTo: string;
};

export type Message = {
  id: string;
  proposal_id?: string | null;
  kind: string;
  status: string;
  scheduled_at: string;
  envelope: {
    subject: string;
    body: string;
    to: string;
    senderName: string;
    replyTo: string;
  };
  error: string | null;
};
export type InitialRecommendation = {
  id: string;
  submittedAt: string;
  sentAt: string | null;
  delivery: string | null;
  ready: boolean;
  canUseAnswers: boolean;
  programs: { code: string; name: string }[];
};
export type ProposalSuggestions = {
  source: "initial" | "checklist" | "catalog";
  status: "suggested" | "review" | "none" | "unavailable";
  programs: { code: string; reason: string }[];
};
export type ConsultantDetail = {
  record: ConsultantLead;
  initialRecommendation?: InitialRecommendation | null;
  recommendationUnavailable?: boolean;
  bookingUrl?: string;
  deliveryDraft?: DeliveryOutcomes;
  proposalDefaults?: {
    baseline?: string;
    successTarget?: string;
    participants?: number;
    days?: number;
    venue?: string;
    location: string;
    spiritualOptIn: boolean;
  };
  workspace: {
    source_id: string | null;
    version: number;
    checklist_revision: number;
    delivery_preparation?: DeliveryPreparation | null;
  } | null;
  tasks: Task[];
  proposals: Proposal[];
  messages: Message[];
  sources: { id: string; submittedAt: string; company: string }[];
  referralHistory?: { channel: string; at: string }[];
  bookings: Booking[];
  activities: {
    id: string;
    event_type: string;
    note: string;
    actor: string;
    created_at: string;
  }[];
  activityTotal: number;
};
export type ConsultantList = {
  session?: ConsultantSession;
  records: ConsultantLead[];
  members: ConsultantMember[];
  actorId: string;
  isAdmin: boolean;
  total: number;
  page: number;
  pageSize: number;
  summary: {
    opportunities: number;
    active: number;
    overdue: number;
    proposals: number;
    handoffs: number;
  };
  tasks: Task[];
  bookings: Booking[];
  catalog: Program[];
};
export class ConsultantRequestError extends Error {
  constructor(message: string, readonly code?: string) {
    super(message);
  }
}

export async function consultantRequest<T>(
  path: string,
  body?: unknown,
  method = "POST",
  signal?: AbortSignal,
): Promise<T> {
  const r = await apiFetch(path, {
    cache: "no-store",
    signal,
    ...(body === undefined
      ? {}
      : {
          method,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }),
  });
  const v = await r.json();
  if (!r.ok)
    throw new ConsultantRequestError(
      v.error || "Data belum dapat diproses. Coba perbarui halaman.",
      v.code,
    );
  return v as T;
}
export async function fetchConsultantFile(path: string, signal?: AbortSignal) {
  const r = await apiFetch(path, { cache: "no-store", signal });
  if (!r.ok) {
    const b = await r.json().catch(() => null);
    throw new Error(b?.error || "Dokumen belum tersedia.");
  }
  return r;
}
export async function downloadConsultantFile(path: string, filename: string) {
  const r = await fetchConsultantFile(path);
  const url = URL.createObjectURL(await r.blob()),
    a = document.createElement("a");
  a.href = url;
  const fromServer = /filename="([A-Za-z0-9._-]+\.pdf)"/i.exec(r.headers.get("Content-Disposition") ?? "")?.[1];
  a.download = fromServer || filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

export async function submitConsultantPdf(path: string, file: File) {
  const response = await apiFetch(path, {
    method: "PUT", headers: { "Content-Type": "application/pdf" }, body: file,
  });
  const result = await response.json().catch(() => null);
  if (!response.ok) throw new Error(result?.error || "PDF belum dapat disimpan.");
  return result as ConsultantDocumentIssue;
}
export const referralChannelLabels: Record<string, string> = {
  recommendation: "Rekomendasi Program", team_diagnosis: "Diagnosis organisasi",
  individual_diagnosis: "Diagnosis individu", inquiry: "Inquiry", booking: "Konsultasi",
};
export const stageLabels: Record<string, string> = {
  identified: "Baru",
  qualified: "Terkualifikasi",
  consultation: "Konsultasi",
  proposal: "Proposal",
  negotiation: "Pembahasan",
  won: "Disepakati",
  lost: "Tidak dilanjutkan",
};
export const messageLabels: Record<string, string> = {
  queued: "Menunggu jadwal",
  processing: "Sedang dikirim",
  accepted: "Diterima penyedia email",
  failed: "Gagal diproses",
  cancelled: "Dibatalkan",
  uncertain: "Pengiriman perlu diperiksa",
};
export const consultantDate = (v?: string | null, locale: "id" | "en" = "id") =>
  v
    ? new Date(v).toLocaleString(locale === "en" ? "en-GB" : "id-ID", {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "Belum dijadwalkan";
export const consultantMoney = (v: number | null) =>
  v === null ? "—" : "Rp" + v.toLocaleString("id-ID");
