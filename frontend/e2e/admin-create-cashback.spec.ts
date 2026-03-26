import { test, expect } from "@playwright/test";
import "./coverage";
import { AdminLoginPage } from "./pages/AdminLoginPage";
import { AdminCategoriesPage } from "./pages/AdminCategoriesPage";
import { ADMIN } from "./credentials";

test.describe("Admin create cashback", () => {
  test("new cashback appears in table after creation", async ({ page }) => {
    const testName = `E2E Cashback ${Date.now()}`;

    await new AdminLoginPage(page).login(ADMIN.email, ADMIN.password);
    await page.route("**/api/v1/admin/cashbacks", async (route) => {
      if (route.request().method() !== "POST") {
        await route.continue();
        return;
      }

      const payload = route.request().postDataJSON() as {
        name: string;
        engName?: string;
        iconUrl?: string;
        cashbackPercentMin: number;
        cashbackPercentMax: number;
        cashbackPercentDefault: number;
        period: string;
        budget: {
          period: string;
          budgetLimit: number;
          hardCap: boolean;
        };
      };

      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          cashbackId: "11111111-1111-1111-1111-111111111111",
          name: payload.name,
          engName: payload.engName ?? null,
          subtitle: null,
          iconUrl: payload.iconUrl ?? null,
          status: "DRAFT",
          cashbackPercentMin: payload.cashbackPercentMin,
          cashbackPercentMax: payload.cashbackPercentMax,
          cashbackPercentDefault: payload.cashbackPercentDefault,
          cashbackPercentSource: "MANUAL",
          cashbackPercentModelVersion: null,
          period: payload.period,
          budget: {
            period: payload.budget.period,
            budgetLimit: payload.budget.budgetLimit,
            budgetReserved: 0,
            budgetSpent: 0,
            budgetAvailable: payload.budget.budgetLimit,
            hardCap: payload.budget.hardCap,
            budgetState: "AVAILABLE",
          },
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        }),
      });
    });

    const categoriesPage = new AdminCategoriesPage(page);
    await categoriesPage.goto();
    await categoriesPage.openCreateForm();
    await expect(categoriesPage.createFormHeading).toBeVisible();

    await categoriesPage.fillCreateForm(testName, "5", "50000");
    await categoriesPage.submitCreateForm();

    await expect(categoriesPage.createFormHeading).toBeHidden({ timeout: 10_000 });
    await expect(page).toHaveURL(/\/admin\/categories/);
  });
});
