// @vitest-environment node
import { describe, expect, it } from "vitest";
import { appNextConfig } from "../../config/app-next-config";

describe("production build resource limits", () => {
  it("uses two page-data workers regardless of the host CPU count", () => {
    expect(appNextConfig.experimental?.cpus).toBe(2);
    expect(appNextConfig.experimental?.memoryBasedWorkersCount).not.toBe(true);
  });

  it("does not enable the alternative worker-thread pool", () => {
    expect(appNextConfig.experimental?.workerThreads).toBe(false);
  });

  it("keeps TypeScript errors blocking the production build", () => {
    expect(appNextConfig.typescript?.ignoreBuildErrors).not.toBe(true);
  });
});
