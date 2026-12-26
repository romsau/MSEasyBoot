import { expect, test } from "@playwright/test";

test.use({ baseURL: "http://localhost:1422" });

test("l'app construite respecte la CSP de Tauri", async ({ page }) => {
  const problems: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") problems.push(message.text());
  });
  page.on("pageerror", (error) => problems.push(error.message));
  await page.addInitScript(() => {
    const answers: Record<string, unknown> = {
      check_releases: { releases: {}, upToDate: true },
      check_update: null,
      detect_firmware: null,
      list_cards: [],
    };
    Object.assign(window, {
      isTauri: true,
      __TAURI_INTERNALS__: { invoke: (command: string) => Promise.resolve(answers[command]) },
    });
    addEventListener("securitypolicyviolation", ({ violatedDirective, blockedURI }) => {
      console.error(`CSP : ${violatedDirective}, ${blockedURI}`);
    });
  });

  const response = await page.goto("/");
  expect(response?.headers()["content-security-policy"]).toContain("default-src 'none'");
  const fontStatuses = () => page.evaluate(() => [...document.fonts].map(({ status }) => status));
  await expect.poll(fontStatuses, "police chargée").toContain("loaded");

  await page.locator(".settings-button").click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.locator(".settings-actions .button").first().click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.reload();
  await page.locator(".screen--welcome .button--gradient").click();
  await expect(page.locator(".empty")).toBeVisible();

  expect(problems).toEqual([]);
});
