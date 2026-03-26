import { type Page } from "@playwright/test";

export class ClientLoginPage {
  constructor(private readonly page: Page) {}

  async goto() {
    await this.page.goto("/login");
  }

  async fill(email: string, password: string) {
    await this.page.getByPlaceholder(/user@example\.com/i).fill(email);
    await this.page.getByPlaceholder(/••••••••/i).fill(password);
  }

  async submit() {
    await this.page.getByRole("button", { name: /sign in/i }).click();
  }

  async login(email: string, password: string) {
    await this.goto();
    await this.fill(email, password);
    await this.submit();
    await this.page.waitForURL(/\/client$/);
  }

  get errorMessage() {
    return this.page.getByText(/invalid email or password|login error/i);
  }
}
