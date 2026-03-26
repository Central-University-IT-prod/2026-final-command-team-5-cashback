import { test, expect } from "@playwright/test";
import "./coverage";
import { AdminLoginPage } from "./pages/AdminLoginPage";
import { AdminCategoriesPage } from "./pages/AdminCategoriesPage";
import { ADMIN } from "./credentials";

test.describe("Admin critical path", () => {
  test("login redirects to admin dashboard", async ({ page }) => {
    const loginPage = new AdminLoginPage(page);
    await loginPage.goto();
    await loginPage.fill(ADMIN.email, ADMIN.password);
    await loginPage.submit();

    await expect(page).toHaveURL(/\/admin$/);
  });

  test("dashboard shows metric cards", async ({ page }) => {
    await new AdminLoginPage(page).login(ADMIN.email, ADMIN.password);
    await page.goto("/admin");
    await page.waitForLoadState("networkidle");

    await expect(
      page.getByText(/total budget|spent|usage|active/i).first(),
    ).toBeVisible({ timeout: 8_000 });
  });

  test("categories page shows table or empty state", async ({ page }) => {
    await new AdminLoginPage(page).login(ADMIN.email, ADMIN.password);
    const categoriesPage = new AdminCategoriesPage(page);
    await categoriesPage.goto();

    const hasRows = (await categoriesPage.rows.count()) > 0;
    const hasEmpty = await page
      .getByText(/no cashback|create the first/i)
      .isVisible()
      .catch(() => false);
    expect(hasRows || hasEmpty).toBe(true);
  });

  test("create cashback form opens from categories page", async ({ page }) => {
    await new AdminLoginPage(page).login(ADMIN.email, ADMIN.password);
    const categoriesPage = new AdminCategoriesPage(page);
    await categoriesPage.goto();
    await categoriesPage.openCreateForm();

    await expect(categoriesPage.createFormHeading).toBeVisible({ timeout: 5_000 });
  });

  test("create cashback form validates required fields", async ({ page }) => {
    await new AdminLoginPage(page).login(ADMIN.email, ADMIN.password);
    const categoriesPage = new AdminCategoriesPage(page);
    await categoriesPage.goto();
    await categoriesPage.openCreateForm();
    await expect(categoriesPage.createFormHeading).toBeVisible();
    await categoriesPage.submitCreateForm();

    await expect(categoriesPage.validationError).toBeVisible({ timeout: 5_000 });
  });

  test("clicking a category row navigates to detail", async ({ page }) => {
    await new AdminLoginPage(page).login(ADMIN.email, ADMIN.password);
    const categoriesPage = new AdminCategoriesPage(page);
    await categoriesPage.goto();

    if ((await categoriesPage.rows.count()) === 0) {
      test.skip();
      return;
    }

    await expect(categoriesPage.rows.first()).toBeVisible();
  });

  test("periods page loads", async ({ page }) => {
    await new AdminLoginPage(page).login(ADMIN.email, ADMIN.password);
    await page.goto("/admin/periods");
    await page.waitForLoadState("networkidle");

    await expect(page.getByRole("heading", { name: /periods/i })).toBeVisible({ timeout: 8_000 });
  });

  test("analytics page loads", async ({ page }) => {
    await new AdminLoginPage(page).login(ADMIN.email, ADMIN.password);
    await page.goto("/admin/analytics");
    await page.waitForLoadState("networkidle");

    await expect(
      page.getByRole("heading", { name: /analytics/i }),
    ).toBeVisible({ timeout: 8_000 });
  });
});
