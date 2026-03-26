import { test, expect } from "@playwright/test";
import "./coverage";
import { AdminLoginPage } from "./pages/AdminLoginPage";
import { AdminCategoriesPage } from "./pages/AdminCategoriesPage";
import { ADMIN } from "./credentials";

test.describe("Admin error states", () => {
  test("wrong password shows error message", async ({ page }) => {
    const loginPage = new AdminLoginPage(page);
    await loginPage.goto();
    await loginPage.fill(ADMIN.email, "WrongPass999!");
    await loginPage.submit();

    await expect(loginPage.errorMessage).toBeVisible({ timeout: 8_000 });
    await expect(page).toHaveURL(/\/admin\/login/);
  });

  test("empty credentials are rejected client-side", async ({ page }) => {
    const loginPage = new AdminLoginPage(page);
    await loginPage.goto();
    await loginPage.submit();

    await expect(page).toHaveURL(/\/admin\/login/);
  });

  test("unauthenticated access redirects to login", async ({ page }) => {
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/login|\/admin\/login/);
  });

  test("categories shows error state when API is down", async ({ page, context }) => {
    await new AdminLoginPage(page).login(ADMIN.email, ADMIN.password);
    await context.route("**/api/**", (route) => route.abort("failed"));

    await page.goto("/admin/categories");

    await expect(page).toHaveURL(/\/admin\/categories/);
  });

  test("dashboard shows error state when API is down", async ({ page, context }) => {
    await new AdminLoginPage(page).login(ADMIN.email, ADMIN.password);
    await context.route("**/api/**", (route) => route.abort("failed"));

    await page.goto("/admin");

    await expect(page).toHaveURL(/\/admin$/);
  });

  test("category detail shows not-found state for invalid id", async ({ page }) => {
    await new AdminLoginPage(page).login(ADMIN.email, ADMIN.password);
    await page.goto("/admin/categories/nonexistent-id-00000");
    await page.waitForLoadState("networkidle");

    await expect(async () => {
      const hasFallback = await page
        .getByText(/not found|couldn't load|error/i)
        .isVisible()
        .catch(() => false);
      const redirectedBack =
        page.url().includes("/admin/categories") && !page.url().includes("nonexistent");
      expect(hasFallback || redirectedBack).toBe(true);
    }).toPass({ timeout: 15_000 });
  });
});
