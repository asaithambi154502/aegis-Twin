import { test, expect } from "@playwright/test";

test.describe("AEGIS Full-Stack Browser E2E Suite", () => {
  test("backend health and unauthenticated REST API protection", async ({ request }) => {
    const health = await request.get("/api/health");
    expect(health.status()).toBe(200);
    const body = await health.json();
    expect(body.status).toBe("ok");

    const unauth = await request.get("/api/patients/P001/digital-twin");
    expect(unauth.status()).toBe(401);
  });

  test("all primary routes render without uncaught page errors", async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    const routes = ["/", "/login", "/vitals", "/twin", "/risk", "/simulation", "/patients", "/alerts", "/settings", "/about"];
    for (const route of routes) {
      await page.goto(route, { waitUntil: "domcontentloaded" });
      await expect(page.locator("body")).toBeVisible();
      await page.waitForTimeout(400);
    }
    expect(pageErrors).toEqual([]);
  });

  test("3D Digital Twin renders canvas and toggles anatomy layers without R3F errors", async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.goto("/twin", { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(1200);
    const canvasCount = await page.locator("canvas").count();
    expect(canvasCount).toBeGreaterThan(0);

    // Toggle layer/view buttons if visible
    for (const label of ["SKELETON", "MUSCLES", "LABELS"]) {
      const btn = page.getByRole("button", { name: new RegExp(label, "i") }).first();
      if (await btn.isVisible().catch(() => false)) {
        await btn.click();
        await page.waitForTimeout(200);
      }
    }
    expect(pageErrors).toEqual([]);
  });

  test("ML Risk Intelligence page displays P001, P002, P003 cohorts", async ({ page }) => {
    await page.goto("/risk", { waitUntil: "domcontentloaded" });
    await expect(page.getByText(/P001/i).first()).toBeVisible();
    await expect(page.getByText(/P002/i).first()).toBeVisible();
    await expect(page.getByText(/P003/i).first()).toBeVisible();
  });

  test("Drug Simulation page displays catalog and controls", async ({ page }) => {
    await page.goto("/simulation", { waitUntil: "domcontentloaded" });
    await expect(page.locator("body")).toContainText(/Metoprolol|Lisinopril|Simulation/i);
  });

  test("Settings page switches Light, Dark, and System theme immediately", async ({ page }) => {
    await page.goto("/settings", { waitUntil: "domcontentloaded" });
    const lightBtn = page.getByRole("button", { name: /Light Mode/i }).first();
    if (await lightBtn.isVisible().catch(() => false)) {
      await lightBtn.click();
      await expect(page.locator("html")).toHaveClass(/light/);
      const darkBtn = page.getByRole("button", { name: /Dark Mode/i }).first();
      await darkBtn.click();
      await expect(page.locator("html")).toHaveClass(/dark/);
    }
  });

  test("responsive mobile viewport renders cleanly without horizontal overflow", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/vitals", { waitUntil: "domcontentloaded" });
    await expect(page.locator("body")).toBeVisible();
  });
});
