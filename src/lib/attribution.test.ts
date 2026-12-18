import { describe, expect, it } from "vitest";
import { readAssessmentAttribution } from "./attribution";

describe("Self Diagnostic attribution", () => {
  it("maps campaign parameters and removes query data from fallback URLs", () => {
    expect(readAssessmentAttribution(
      "?utm_source=google&utm_medium=cpc&utm_campaign=ceo&gclid=click-1",
      "https://app.binahub.id/insight?utm_source=google",
      "https://binahub.id/insight?private=value",
    )).toEqual({
      utmSource: "google",
      utmMedium: "cpc",
      utmCampaign: "ceo",
      gclid: "click-1",
      landingPage: "https://app.binahub.id/insight",
      referrer: "https://binahub.id/insight",
    });
  });

  it("detects ChatGPT both from its search tags and from the browser referrer", () => {
    const direct = "https://app.binahub.id/discovery";
    expect(readAssessmentAttribution("?utm_source=chatgpt.com", direct, "")).toMatchObject({
      utmSource: "chatgpt.com", utmMedium: "ai_referral",
    });
    expect(readAssessmentAttribution("", direct, "https://chat.openai.com/c/example")).toMatchObject({
      utmSource: "chatgpt.com", utmMedium: "ai_referral",
    });
    expect(readAssessmentAttribution("?utm_source=instagram&utm_medium=paid_social", direct, "https://chatgpt.com")).toMatchObject({
      utmSource: "instagram", utmMedium: "paid_social",
    });
  });

  it("does not treat program access as a marketing source", () => {
    expect(readAssessmentAttribution("?source=program", "https://app.binahub.id/insight", "")).toEqual({
      landingPage: "https://app.binahub.id/insight",
    });
  });
});
