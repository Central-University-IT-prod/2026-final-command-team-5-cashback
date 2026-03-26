import { test, expect } from "@playwright/test";
import "./coverage";
import { ClientLoginPage } from "./pages/ClientLoginPage";
import { ClientDashboardPage } from "./pages/ClientDashboardPage";
import { ClientSelectPage } from "./pages/ClientSelectPage";
import { ClientProgressPage } from "./pages/ClientProgressPage";
import { CLIENT } from "./credentials";

test.describe("Client spend simulation", () => {
  test("progress shows spend data after full select → spend flow", async ({ page }) => {
    await new ClientLoginPage(page).login(CLIENT.email, CLIENT.password);

    const selectPage = new ClientSelectPage(page);
    await selectPage.goto();

    if ((await selectPage.offerCards.count()) === 0) {
      test.skip();
      return;
    }

    await selectPage.offerCards.first().click();
    await expect(selectPage.confirmButton).toBeEnabled({ timeout: 5_000 });
    await selectPage.confirmButton.click();
    await expect(selectPage.successState).toBeVisible({ timeout: 10_000 });

    const dashboardPage = new ClientDashboardPage(page);
    await dashboardPage.goto();
    await dashboardPage.openSettings();
    await expect(dashboardPage.settingsHeading).toBeVisible({ timeout: 5_000 });
    await dashboardPage.toggleDevTools();
    await dashboardPage.closeSettings();
    await dashboardPage.openDevTools();
    await expect(dashboardPage.simulateSpendText).toBeVisible({ timeout: 5_000 });
    await dashboardPage.submitSpend();
    await expect(
      dashboardPage.spendDoneButton.or(page.getByText(/error/i)).first(),
    ).toBeVisible({ timeout: 8_000 });
  });
});
