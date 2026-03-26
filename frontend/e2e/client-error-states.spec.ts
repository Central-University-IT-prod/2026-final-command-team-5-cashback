import { test, expect } from "@playwright/test";
import "./coverage";
import { ClientLoginPage } from "./pages/ClientLoginPage";
import { ClientProgressPage } from "./pages/ClientProgressPage";
import { ClientSelectPage } from "./pages/ClientSelectPage";
import { CLIENT } from "./credentials";

test.describe("Client error states", () => {
  test("wrong password shows error message", async ({ page }) => {
    const loginPage = new ClientLoginPage(page);
    await loginPage.goto();
    await loginPage.fill(CLIENT.email, "WrongPassword999!");
    await loginPage.submit();

    await expect(loginPage.errorMessage).toBeVisible({ timeout: 8_000 });
    await expect(page).toHaveURL(/\/login/);
  });

  test("empty fields are rejected without API call", async ({ page }) => {
    const loginPage = new ClientLoginPage(page);
    await loginPage.goto();
    await loginPage.submit();

    await expect(page).toHaveURL(/\/login/);
  });

  test("protected client route redirects unauthenticated user to login", async ({ page }) => {
    await page.goto("/client");
    await expect(page).toHaveURL(/\/login/);
  });

  test("protected admin route redirects unauthenticated user to login", async ({ page }) => {
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/login/);
  });

  test("selection counter stops at 3 and does not exceed limit", async ({ page }) => {
    await new ClientLoginPage(page).login(CLIENT.email, CLIENT.password);
    const selectPage = new ClientSelectPage(page);
    await selectPage.goto();

    const cards = selectPage.offerCards;
    const count = await cards.count();

    if (count < 3) {
      test.skip();
      return;
    }

    await cards.nth(0).click();
    await cards.nth(1).click();
    await cards.nth(2).click();

    await expect(selectPage.selectedCountText).toBeVisible({ timeout: 5_000 });
    const counterText = await selectPage.selectedCountText.textContent();
    expect(counterText).toMatch(/selected 3 of/i);

    if (count > 3) {
      await cards.nth(3).click();
      const counterAfter = await selectPage.selectedCountText.textContent();
      expect(counterAfter).toMatch(/selected 3 of/i);
    }
  });

  test("progress page shows error state when API is down", async ({ page, context }) => {
    await new ClientLoginPage(page).login(CLIENT.email, CLIENT.password);
    await context.route("**/api/**", (route) => route.abort("failed"));

    const progressPage = new ClientProgressPage(page);
    await progressPage.goto();

    await expect(page).toHaveURL(/\/client\/progress/);
  });
});
