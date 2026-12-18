import { detectReferral } from "./inbound-referral";

export type AssessmentAttribution = {
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmContent?: string;
  utmTerm?: string;
  gclid?: string;
  fbclid?: string;
  msclkid?: string;
  landingPage?: string;
  referrer?: string;
};

const JOURNEY_STORAGE_KEY = "binahub.inboundJourney.v1";
const JOURNEY_TTL = 30 * 86400_000;
let currentJourney: { id: string; expiresAt: number; touch?: string } | undefined;
let lastEntry = "";
let registeredPage = false;
const JOURNEY_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function clean(value: string | null, maxLength: number) {
  const trimmed = value?.trim();
  return trimmed ? trimmed.slice(0, maxLength) : undefined;
}

function trackingValue(value: string | null, maxLength: number) {
  const cleaned = clean(value, maxLength);
  return cleaned && !/@|[\r\n]|https?:\/\/|(?:access_token|api_key|secret)=/i.test(cleaned) ? cleaned : undefined;
}

function locationWithoutQuery(value: string) {
  try {
    const url = new URL(value);
    return `${url.origin}${url.pathname}`.slice(0, 2048);
  } catch {
    return undefined;
  }
}

export function readAssessmentAttribution(search: string, currentUrl: string, documentReferrer: string): AssessmentAttribution {
  const params = new URLSearchParams(search);
  const explicitSource = trackingValue(params.get("source"), 200);
  const explicitUtm = trackingValue(params.get("utm_source"), 200);
  const inferred = detectReferral(explicitUtm || (explicitSource === "program" ? undefined : explicitSource), params.get("referrer") || documentReferrer);
  const attribution: AssessmentAttribution = {
    utmSource: inferred?.source || explicitUtm || (explicitSource === "program" ? undefined : explicitSource),
    utmMedium: trackingValue(params.get("utm_medium"), 200) || inferred?.medium,
    utmCampaign: trackingValue(params.get("utm_campaign"), 300),
    utmContent: trackingValue(params.get("utm_content"), 300),
    utmTerm: trackingValue(params.get("utm_term"), 300),
    gclid: trackingValue(params.get("gclid"), 500),
    fbclid: trackingValue(params.get("fbclid"), 500),
    msclkid: trackingValue(params.get("msclkid"), 500),
    landingPage: locationWithoutQuery(params.get("landing_page") || "") || locationWithoutQuery(currentUrl),
    referrer: locationWithoutQuery(params.get("referrer") || "") || locationWithoutQuery(documentReferrer),
  };

  return Object.fromEntries(Object.entries(attribution).filter(([, value]) => Boolean(value))) as AssessmentAttribution;
}

/** Carries only an opaque UUID across the public site and app. No name, email,
 * campaign detail, or assessment answer is ever placed in this browser key. */
export function readAssessmentJourneyId(search: string) {
  const incoming = new URLSearchParams(search).get("bh_journey")?.trim();
  if (incoming && JOURNEY_ID_PATTERN.test(incoming)) {
    if (incoming !== storedJourney()?.id) storeAssessmentJourneyId(incoming);
    return incoming;
  }
  return storedJourney()?.id;
}

function storedJourney() {
  try {
    if (!currentJourney) {
      const stored = window.localStorage.getItem(JOURNEY_STORAGE_KEY);
      if (stored && JOURNEY_ID_PATTERN.test(stored)) {
        storeAssessmentJourneyId(stored);
      } else if (stored) {
        currentJourney = JSON.parse(stored);
      }
    }
    if (currentJourney && JOURNEY_ID_PATTERN.test(currentJourney.id) && currentJourney.expiresAt > Date.now()) return currentJourney;
  } catch { /* Storage is optional. Old raw UUIDs can start a new journey. */ }
  return undefined;
}

export function storeAssessmentJourneyId(journeyId: string, touch = currentJourney?.touch) {
  if (!JOURNEY_ID_PATTERN.test(journeyId)) return;
  currentJourney = { id: journeyId, expiresAt: Date.now() + JOURNEY_TTL, touch };
  try { window.localStorage.setItem(JOURNEY_STORAGE_KEY, JSON.stringify(currentJourney)); } catch { /* optional storage */ }
}

export async function recordAssessmentEntry(routePath: string, search: string) {
  const attribution = readAssessmentAttribution(search, window.location.href, registeredPage ? "" : document.referrer);
  registeredPage = true;
  const incoming = new URLSearchParams(search).get("bh_journey");
  const previous = readAssessmentJourneyId(search);
  const touch = (attribution.utmSource || attribution.utmCampaign)
    ? JSON.stringify([attribution.utmSource, attribution.utmMedium, attribution.utmCampaign, attribution.utmContent])
    : undefined;
  const id = !previous || (touch && touch !== storedJourney()?.touch && !JOURNEY_ID_PATTERN.test(incoming || ""))
    ? crypto.randomUUID() : previous;
  storeAssessmentJourneyId(id, touch);
  const entry = JSON.stringify([id, routePath, touch]);
  if (entry === lastEntry) return;
  lastEntry = entry;
  const response = await fetch("/api/acquisition/journey", {
    method: "POST", headers: { "Content-Type": "application/json" }, keepalive: true,
    body: JSON.stringify({ journeyId: id, routePath, attribution, eventType: routePath === "/discovery" || routePath === "/insight/individual" ? "assessment_started" : "landing_view" }),
  });
  if (!response.ok && lastEntry === entry) lastEntry = "";
}
