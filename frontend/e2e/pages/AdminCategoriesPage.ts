import { type Page } from "@playwright/test";

export class AdminCategoriesPage {
  constructor(private readonly page: Page) {}

  async goto() {
    await this.page.goto("/admin/categories");
    await this.page.waitForURL(/\/admin\/categories/);
  }

  get rows() {
    return this.page.locator("tbody tr");
  }

  get createFormHeading() {
    return this.page.getByRole("heading", { name: /new cashback/i });
  }

  get validationError() {
    return this.page.getByText(/required|select an icon|min/i).first();
  }

  async openCreateForm() {
    await this.page.getByRole("button", { name: /create/i }).first().click();
  }

  async fillCreateForm(name: string, percent: string, budget: string) {
    await this.page.getByPlaceholder(/russian name/i).fill(name);
    await this.page
      .getByText("Icon", { exact: true })
      .locator("xpath=../../div[2]/button[1]")
      .click();
    await this.page.getByPlaceholder(/default %/i).fill(percent);
    await this.page.getByPlaceholder(/budget/i).fill(budget);
  }

  async submitCreateForm() {
    await this.page.getByRole("button", { name: /create cashback/i }).click();
  }

  async search(query: string) {
    await this.page.getByPlaceholder(/search by name/i).fill(query);
  }
}
