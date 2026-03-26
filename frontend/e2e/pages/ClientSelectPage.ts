import { type Page } from "@playwright/test";

export class ClientSelectPage {
  constructor(private readonly page: Page) {}

  async goto() {
    await this.page.goto("/client/select");
    await this.page.waitForLoadState("networkidle");
  }

  get offerCards() {
    return this.page.locator("div.cursor-pointer").filter({ hasText: /up to/i });
  }

  get confirmButton() {
    return this.page.getByRole("button", { name: /confirm/i });
  }

  get emptyState() {
    return this.page.getByText(/unavailable|no cashback|no offers/i);
  }

  get successState() {
    return this.page
      .getByText(/done|confirmed|great/i)
      .or(this.page.locator("[data-testid='success']"));
  }

  get selectedCountText() {
    return this.page.getByText(/selected \d+ of/i).first();
  }
}
