import { describe, expect, it } from "vitest";
import { getPostApplyRoute, LIVE_VITALS_ROUTE } from "../shared/clinicalFlow";

describe("clinical apply flow", () => {
  it("redirects only after an applied intervention succeeds", () => {
    expect(getPostApplyRoute(false)).toBeNull();
    expect(getPostApplyRoute(true)).toBe(LIVE_VITALS_ROUTE);
  });
});
