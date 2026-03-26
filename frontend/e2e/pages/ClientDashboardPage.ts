import { type Page } from "@playwright/test";

export class ClientDashboardPage {
  constructor(private readonly page: Page) {}

  async goto() {
    await this.page.goto("/client");
    await this.page.waitForLoadState("networkidle");
  }

  get cashbackCards() {
    return this.page.locator("[data-testid='cashback-card']");
  }

  get myCategoriesText() {
    return this.page.getByText("My categories").last();
  }

  get settingsHeading() {
    return this.page.getByRole("heading", { name: /settings/i });
  }

  get simulateSpendText() {
    return this.page.getByText(/simulate spend/i);
  }

  get devToolsFab() {
    return this.page.getByRole("button", { name: /dev tools/i });
  }

  get spendDoneButton() {
    return this.page.getByRole("button", { name: /done/i });
  }

  async openSettings() {
    await this.page.getByRole("button", { name: /settings/i }).click();
  }

  async toggleDevTools() {
    await this.page.getByText("Dev Tools").locator("xpath=../..").getByRole("button").click();
  }

  async closeSettings() {
    await this.page.keyboard.press("Escape");
  }

  async openDevTools() {
    await this.devToolsFab.click();
  }

  async submitSpend() {
    await this.page.getByRole("button", { name: /simulate spend/i }).click();
  }
}
