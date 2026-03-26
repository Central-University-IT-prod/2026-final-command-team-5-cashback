import { test, expect } from "@playwright/test";
import "./coverage";
import { ClientLoginPage } from "./pages/ClientLoginPage";
import { ClientDashboardPage } from "./pages/ClientDashboardPage";
import { ClientSelectPage } from "./pages/ClientSelectPage";
import { ClientProgressPage } from "./pages/ClientProgressPage";
import { CLIENT } from "./credentials";

test.describe("Client critical path", () => {
  test("login redirects to client dashboard", async ({ page }) => {
    const loginPage = new ClientLoginPage(page);
    await loginPage.goto();
    await loginPage.fill(CLIENT.email, CLIENT.password);
    await loginPage.submit();

    await expect(page).toHaveURL(/\/client$/);
  });

  test("dashboard shows active cashbacks or empty state", async ({ page }) => {
    await new ClientLoginPage(page).login(CLIENT.email, CLIENT.password);
    const dashboardPage = new ClientDashboardPage(page);
    await dashboardPage.goto();

    const hasCards = (await dashboardPage.cashbackCards.count()) > 0;
    const hasMyCat = await dashboardPage.myCategoriesText.isVisible().catch(() => false);
    expect(hasCards || hasMyCat).toBe(true);
  });

  test("select page loads", async ({ page }) => {
    await new ClientLoginPage(page).login(CLIENT.email, CLIENT.password);
    await page.goto("/client/select");

    await expect(page).toHaveURL(/\/client\/select/);
  });

  test("client can select a cashback and confirm", async ({ page }) => {
    await new ClientLoginPage(page).login(CLIENT.email, CLIENT.password);
    const selectPage = new ClientSelectPage(page);
    await selectPage.goto();

    if ((await selectPage.offerCards.count()) === 0) {
      await expect(selectPage.emptyState).toBeVisible();
      return;
    }

    await selectPage.offerCards.first().click();
    await expect(selectPage.confirmButton).toBeEnabled();
    await selectPage.confirmButton.click();

    await expect(selectPage.successState).toBeVisible({ timeout: 10_000 });
  });

  test("progress page shows history or empty state", async ({ page }) => {
    await new ClientLoginPage(page).login(CLIENT.email, CLIENT.password);
    const progressPage = new ClientProgressPage(page);
    await progressPage.goto();

    const hasData = await progressPage.historyHeading.isVisible().catch(() => false);
    const hasEmpty = await progressPage.emptyState.isVisible().catch(() => false);
    expect(hasData || hasEmpty).toBe(true);
  });
});
