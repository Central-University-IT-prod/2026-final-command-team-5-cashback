import { type Page } from "@playwright/test";

export class ClientProgressPage {
  constructor(private readonly page: Page) {}

  async goto() {
    await this.page.goto("/client/progress");
    await this.page.waitForURL(/\/client\/progress/);
  }

  get historyHeading() {
    return this.page.getByRole("heading", { name: /history/i });
  }

  get byCategoryHeading() {
    return this.page.getByRole("heading", { name: /by category/i });
  }

  get emptyState() {
    return this.page.getByText(/no data/i);
  }
}
