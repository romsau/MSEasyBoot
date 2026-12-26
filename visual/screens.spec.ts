import { AxeBuilder } from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const SMALLEST_WINDOW = { width: 450, height: 540 };
const mainButton = (page: Page) => page.locator(".screen-footer .button--gradient");

async function chooseLanguage(page: Page, language: string) {
  await page.addInitScript((chosenLanguage) => {
    localStorage.setItem("mseasyboot.language", chosenLanguage);
  }, language);
}

async function checkNothingOutside(page: Page) {
  const outside = await page.evaluate(({ width, height }) => {
    const elements = [...document.querySelectorAll(".page *, .dialog, .dialog *")];
    return elements
      .filter((element) => {
        const box = element.getBoundingClientRect();
        const isVisible = box.width > 0 && box.height > 0;
        const canScroll = element.closest(".screen-content") !== null;
        const isBelow = !canScroll && box.bottom > height + 1;
        return isVisible && (box.right > width + 1 || box.left < -1 || isBelow);
      })
      .map((element) => element.outerHTML.slice(0, 80));
  }, page.viewportSize()!);
  expect(outside, "rien ne dépasse de la fenêtre").toEqual([]);
}

async function waitForAnimations(page: Page) {
  await page.evaluate(async () => {
    const endingAnimations = document
      .getAnimations()
      .filter((animation) => animation.effect?.getComputedTiming().endTime !== Infinity);
    await Promise.allSettled(endingAnimations.map((animation) => animation.finished));
  });
}

async function checkScreen(page: Page, name: string) {
  await page.evaluate(() => document.fonts.ready);
  await expect(page).toHaveScreenshot(`${name}.png`, {
    animations: "disabled",
    maxDiffPixels: 40,
  });
  await checkNothingOutside(page);

  await waitForAnimations(page);
  const { violations } = await new AxeBuilder({ page }).analyze();
  const problems = violations.map(({ id, nodes }) => `${id} : ${nodes[0]?.html ?? ""}`);
  expect.soft(problems, "accessibilité").toEqual([]);
}

async function openCards(page: Page, address = "/") {
  await page.goto(address);
  await page.locator(".screen--welcome .button--gradient").click();
}

async function openSystems(page: Page, address = "/") {
  await openCards(page, address);
  await mainButton(page).click();
  await page.locator(".choice-row", { hasText: "MPC 600 S" }).click();
}

async function openRemoval(page: Page, address: string) {
  await openCards(page, address);
  await mainButton(page).click();
  await page.locator(".choice-row", { hasText: "SampQOL" }).click();
  await mainButton(page).click();
  await page.locator(".dialog .button--gradient").click();
}

async function openInstallation(page: Page, address: string) {
  await openSystems(page, address);
  await page.getByRole("button", { name: "1.4" }).click();
  await page.locator(".choice-row-note .chip").click();
  await mainButton(page).click();
}

for (const language of ["fr", "en"]) {
  test(`${language}, petite fenêtre`, async ({ page }) => {
    await page.setViewportSize(SMALLEST_WINDOW);
    await chooseLanguage(page, language);
    await page.goto("/");
    await expect(page.locator(".screen--welcome")).toBeVisible();
    await checkNothingOutside(page);
    await page.locator(".settings-button").click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await checkNothingOutside(page);
    await openCards(page);
    await expect(page.locator(".choice-row")).toHaveCount(2);
    await checkNothingOutside(page);
    await openSystems(page);
    await page.getByRole("button", { name: "1.4" }).click();
    await checkNothingOutside(page);
    await page.locator(".choice-row", { hasText: "Melodee" }).click();
    await mainButton(page).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await checkNothingOutside(page);
    await openInstallation(page, "/?hold=28");
    await expect(page.getByRole("progressbar").first()).toHaveAttribute("aria-valuenow", "28");
    await checkNothingOutside(page);
    await openInstallation(page, "/?skip=network");
    await expect(mainButton(page)).toBeVisible();
    await checkNothingOutside(page);
    await page
      .locator(".screen-footer .button--soft")
      .getByText(/Continue/)
      .click();
    await expect(page.locator(".gestures")).toBeVisible();
    await checkNothingOutside(page);
  });

  for (const colorScheme of ["light", "dark"] as const) {
    test.describe(`${language}, ${colorScheme}`, () => {
      const nameOf = (screen: string) => `${language}-${colorScheme}-${screen}`;
      test.use({ colorScheme });
      test.beforeEach(async ({ page }) => {
        await chooseLanguage(page, language);
      });

      test("accueil, réglages et crédits", async ({ page }) => {
        await page.goto("/");
        await checkScreen(page, nameOf("accueil"));
        await page.locator(".settings-button").click();
        await checkScreen(page, nameOf("reglages"));
        await page.locator(".settings-actions .button").first().click();
        await checkScreen(page, nameOf("credits"));
      });

      test("mise à jour de l'app", async ({ page }) => {
        await page.goto("/?update=1.1.0&hold=42");
        await expect(page.locator(".update-notice")).toBeVisible();
        await checkScreen(page, nameOf("mise-a-jour"));
        await page.locator(".update-notice .chip").click();
        await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "42");
        await checkScreen(page, nameOf("mise-a-jour-en-cours"));
        await page.goto("/?update=1.1.0");
        await page.locator(".update-notice .chip").click();
        await expect(page.getByRole("progressbar")).toBeVisible();
        await expect(page.locator(".update-notice .chip")).toBeVisible();
        await checkScreen(page, nameOf("mise-a-jour-prete"));
        await page.goto("/?update=1.1.0&stop=network");
        await page.locator(".update-notice .chip").click();
        await expect(page.getByRole("alert")).toBeVisible();
        await checkScreen(page, nameOf("mise-a-jour-echouee"));
      });

      test("carte, formatage, puis aucune carte", async ({ page }) => {
        await openCards(page);
        await expect(page.locator(".choice-row")).toHaveCount(2);
        await checkScreen(page, nameOf("carte"));
        await page.locator(".choice-row .chip").click();
        await checkScreen(page, nameOf("formatage"));
        await openCards(page, "/?cards=none");
        await expect(page.locator(".empty")).toBeVisible();
        await checkScreen(page, nameOf("sans-carte"));
      });

      test("un seul OS", async ({ page }) => {
        await openSystems(page, "/?cards=empty");
        await checkScreen(page, nameOf("un-seul-os"));
      });

      test("plusieurs OS, puis Developer Mode", async ({ page }) => {
        await openSystems(page);
        await page.getByRole("button", { name: "1.4" }).click();
        await checkScreen(page, nameOf("plusieurs-os"));
        await page.getByRole("button", { name: "Developer Mode" }).click();
        await checkScreen(page, nameOf("developer-mode"));
      });

      test("désinstallation", async ({ page }) => {
        await openCards(page);
        await mainButton(page).click();
        await page.locator(".choice-row", { hasText: "SampQOL" }).click();
        await checkScreen(page, nameOf("desinstaller"));
        await mainButton(page).click();
        await checkScreen(page, nameOf("confirmation"));
        await openRemoval(page, "/?hold=40");
        await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "40");
        await checkScreen(page, nameOf("desinstallation"));
      });

      test("installation en cours", async ({ page }) => {
        await openInstallation(page, "/?hold=28");
        await expect(page.getByRole("progressbar").first()).toHaveAttribute("aria-valuenow", "28");
        await checkScreen(page, nameOf("installation"));
      });

      test("installation arrêtée", async ({ page }) => {
        await openInstallation(page, "/?stop=cardLocked&at=60");
        await expect(page.getByRole("alert")).toBeVisible();
        await checkScreen(page, nameOf("arret"));
      });

      test("OS manquant, puis carte prête", async ({ page }) => {
        await openInstallation(page, "/?skip=network");
        await page
          .locator(".screen-footer .button--soft")
          .getByText(/Continue/)
          .click();
        await checkScreen(page, nameOf("carte-prete"));
      });

      test("les dégradés bougent", async ({ page }) => {
        await openSystems(page);
        await page.getByRole("button", { name: "1.4" }).click();
        await page.getByRole("button", { name: "Developer Mode" }).click();
        for (const selector of [".gradient-text", ".button--gradient"]) {
          const position = () =>
            page
              .locator(selector)
              .first()
              .evaluate((element) => getComputedStyle(element).backgroundPosition);
          const firstPosition = await position();
          await expect.poll(position).not.toBe(firstPosition);
        }
      });
    });
  }
}
